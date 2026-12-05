// Puts a scene on the page: each mark has one element, found again by its key, and only what changed is written.
import { blend, HALO_IN } from "../engine/blend";
import type { Box, Mark, MaskKind, Point, Run, Scene, Segment, Text } from "../scene";
import { arcPath, elbowPath, runPath, widthShown } from "./paths";
import { arrowPath, bracketPath, cutPath } from "./annotation-paths";
import { moveBy, moveValue, stopMoves } from "./path-moves";

const SVG = "http://www.w3.org/2000/svg";

export interface Canvas {
	svg: SVGSVGElement;

	/** Over the drawing, for the texts. */
	layer: HTMLElement;
}

// A line and a diamond are paths, so the CSS driver can move them: the ends of a `line` and the corners of a `polygon` are no CSS properties.
const TAGS: Record<Mark["kind"], string> = { box: "rect", run: "path", point: "circle", segment: "path", arc: "path", text: "div" };

const tagOf = (mark: Mark): string => (mark.kind === "point" && mark.shape !== "circle" ? (mark.shape === "square" ? "rect" : "path") : TAGS[mark.kind]);

// The elements of each drawing by key, and the mark each one shows now.
const elements = new WeakMap<SVGSVGElement, Map<string, Element>>();
const written = new WeakMap<Element, Mark>();

// The gradient of each area that fades towards zero, and how many were made, for their ids.
const fades = new WeakMap<Element, Element>();
let fadeCount = 0;

// The style of a mark as written, so a new one, such as names that get smaller, replaces it.
const styles = new WeakMap<Element, string>();

// The masks of each drawing by kind, such as the cover of a reference line, and how many were made, for their ids.
const masks = new WeakMap<SVGSVGElement, Map<MaskKind, Element>>();
let maskCount = 0;

// Larger than any chart, so a mask has no edge of its own; a line across the chart has no height, which a mask by its box would need.
const MASK_REACH = 100000;

const maskOf = (svg: SVGSVGElement, kind: MaskKind): Element => {
	const made = masks.get(svg) ?? new Map<MaskKind, Element>();
	masks.set(svg, made);
	let mask = made.get(kind);

	if (!mask) {
		mask = document.createElementNS(SVG, "mask");
		set(mask, { id: `tf-mask-${++maskCount}`, maskUnits: "userSpaceOnUse", x: -MASK_REACH, y: -MASK_REACH, width: 2 * MASK_REACH, height: 2 * MASK_REACH });
		svg.prepend(mask);
		made.set(kind, mask);
	}

	return mask;
};

/** An element for `mark`, with the series and the row it shows, counted from 1 as in the published library. */
const make = (mark: Mark): Element => {
	const element = mark.kind === "text" ? document.createElement("div") : document.createElementNS(SVG, tagOf(mark));
	const { series, row } = mark.source ?? {};
	if (series !== undefined) element.setAttribute("data-series", String(series + 1));
	if (row !== undefined) element.setAttribute("data-row", String(row + 1));
	return element;
};

const set = (element: Element, values: Record<string, number | string>): void => {
	for (const [name, value] of Object.entries(values)) element.setAttribute(name, typeof value === "number" ? String(Math.round(value * 100) / 100) : value);
};

const rounded = (value: number): number => Math.round(value * 100) / 100;

/** Where a text is cut off: its clip box as an inset of its own box, which is centred on its place. */
const clipOf = ({ x, y, clip, size }: Text): string => {
	const [[left, top, width, height], [own, high]] = [clip ?? [0, 0, 0, 0], size ?? [0, 0]];
	const inset = [top - (y - high / 2), x + own / 2 - (left + width), y + high / 2 - (top + height), left - (x - own / 2)];
	return `inset(${inset.map((value) => `${rounded(value)}px`).join(" ")})`;
};

/** A colour of a mark as red, green, blue and maybe alpha, in CSS. */
export const inkCss = ([red, green, blue, alpha = 1]: number[]): string => `rgb(${[red, green, blue].map(Math.round).join(" ")} / ${rounded(alpha)})`;

/** A point as a circle, a square or a diamond of the same weight. */
const pointGeometry = ({ x, y, size, shape }: Point): Record<string, number | string> => {
	if (shape === "circle") return { cx: x, cy: y, r: size };
	if (shape === "square") return { x: x - size * 0.88, y: y - size * 0.88, width: size * 1.76, height: size * 1.76 };
	const corner = size * 1.2;
	return { d: `M${rounded(x)},${rounded(y - corner)}L${rounded(x + corner)},${rounded(y)}L${rounded(x)},${rounded(y + corner)}L${rounded(x - corner)},${rounded(y)}Z` };
};

/**
 * A box with a rounded end: rounded on all corners and longer by the radius past its base, where its clip (`baseClip`) cuts it
 * square again. So it stays a rect, which moves in CSS in every browser.
 */
const roundedOf = ({ x, y, width, height, radius = 0, base }: Box): Record<string, number> => {
	const [wide, high] = [Math.max(width, 0), Math.max(height, 0)];
	const longer = { top: { y: y - radius, height: high + radius }, bottom: { height: high + radius }, left: { x: x - radius, width: wide + radius }, right: { width: wide + radius } }[base ?? "bottom"];
	return { x, y, width: wide, height: high, rx: radius, ...longer };
};

const baseClip = ({ radius = 0, base }: Box): string => {
	const sides = { top: [radius, 0, 0, 0], right: [0, radius, 0, 0], bottom: [0, 0, radius, 0], left: [0, 0, 0, radius] }[base ?? "bottom"];
	return `inset(${sides.map((side) => `${rounded(side)}px`).join(" ")}) fill-box`;
};

/** Where a mark is, as the attributes (or CSS properties) of its element; `whole` draws all of a line that sweeps in, for a clip. */
const geometryOf = (mark: Exclude<Mark, { kind: "text" }>, whole = false): Record<string, number | string> => {
	if (mark.kind === "box") return mark.radius ? roundedOf(mark) : { x: mark.x, y: mark.y, width: Math.max(mark.width, 0), height: Math.max(mark.height, 0) };
	if (mark.kind === "run") return { d: runPath(whole ? { ...mark, reveal: undefined } : mark) || "M0,0" };
	if (mark.kind === "arc") return { d: arcPath(mark) || "M0,0" };
	if (mark.kind === "segment" && mark.elbow) return { d: elbowPath(mark, mark.elbow) };
	if (mark.kind === "segment" && mark.bracket) return { d: bracketPath(mark, mark.bracket) };
	if (mark.kind === "segment" && mark.arrow) return { d: arrowPath(mark, mark.arrow) };
	if (mark.kind === "segment" && mark.cut) return { d: cutPath(mark, mark.cut) };
	if (mark.kind === "segment") return { d: `M${rounded(mark.x1)},${rounded(mark.y1)}L${rounded(mark.x2)},${rounded(mark.y2)}` };
	return pointGeometry(mark);
};

// Whether a browser takes a property of the geometry in CSS: Safari has no `d`, so a path keeps its attribute there and does not move.
const inCss = new Map<string, boolean>();

const takesCss = (name: string, value: string): boolean => {
	if (!inCss.has(name)) inCss.set(name, typeof CSS !== "undefined" && CSS.supports(name, value));
	return inCss.get(name) as boolean;
};

// Without CSS paths, the points of a line move as their line does, frame by frame, so both turn round alike.
const PATH = 'path("M0 0")';

/**
 * With the CSS driver a line that sweeps in, and an area on a chart that steps, is whole under a clip that opens from left to
 * right, as in the published library. Part of the way, it ends at the point it reaches; none or all of it has a little room
 * around, for its width. Once clipped, it keeps a clip.
 */
const writeReveal = (style: CSSStyleDeclaration, reveal: number | undefined): void => {
	if (reveal === undefined && !style.clipPath) return;
	const shown = reveal ?? 1;
	const room = shown <= 0 ? 10 : shown >= 1 ? -10 : 0;
	style.clipPath = `inset(-10px calc(${rounded((1 - shown) * 100)}% + ${room}px) -10px -10px)`;
};

/** Whether a mark moves frame by frame: a point, where its line has to. */
const movesByFrame = (mark: Mark): boolean => mark.kind === "point" && !takesCss("d", PATH);

/** A step line or area at a moment: its path, and the clip of an area. */
const writeFlat = (element: Element, style: CSSStyleDeclaration, run: Run): void => {
	set(element, { d: runPath(run) || "M0,0" });
	if (run.bottoms) writeReveal(style, widthShown(run));
};

/** With the CSS driver, a step line or area is drawn on each frame between `before` and `run`, so it goes up or down before it goes on. */
const moveFlat = (element: Element, style: CSSStyleDeclaration, before: Mark | undefined, run: Run, motion: Motion): void => {
	const write = (share: number) => writeFlat(element, style, share < 1 && before ? (blend(before, run, share) as Run) : run);
	moveBy(element, "flat", write, before?.kind === "run" ? motion.duration : 0, motion.delay, motion.curve);
};

/** The geometry as CSS properties, which a transition can move: lengths in pixels, a path as `path()`; else it moves frame by frame. */
const writeStyled = (element: Element, mark: Mark, style: CSSStyleDeclaration, geometry: Record<string, number | string>, motion: Motion): void => {
	const byFrame = movesByFrame(mark);

	for (const [name, value] of Object.entries(geometry)) {
		const css = typeof value === "number" ? `${rounded(value)}px` : `path("${value}")`;
		const text = typeof value === "number" ? String(rounded(value)) : value;
		if (!byFrame && takesCss(name, css)) style.setProperty(name, css);
		else moveValue(element, name, text, motion.duration, motion.delay, motion.curve);
	}
};

/**
 * The fill of an area that fades towards zero: a gradient in the box of the area, so it follows the area as it moves, with the
 * style of its series for its colour. Its stops are full at the top and the bottom, and faded at zero.
 */
const writeFade = (svg: SVGSVGElement, element: Element, mark: Run, before: Mark | undefined): void => {
	if (mark.fade === undefined) return;
	let gradient = fades.get(element);

	if (!gradient) {
		gradient = document.createElementNS(SVG, "linearGradient");
		set(gradient, { id: `tf-fade-${++fadeCount}`, x1: 0, x2: 0, y1: 0, y2: 1 });
		svg.prepend(gradient);
		fades.set(element, gradient);
	}

	(element as SVGElement).style.fill = `url(#${gradient.id})`;
	if (gradient.getAttribute("style") !== mark.style) gradient.setAttribute("style", mark.style);
	if (before?.kind === "run" && before.fade === mark.fade && gradient.firstChild) return;

	const stops: [number, boolean][] = [...(mark.fade > 0 ? [[0, false] as [number, boolean]] : []), [mark.fade, true], ...(mark.fade < 1 ? [[1, false] as [number, boolean]] : [])];
	gradient.innerHTML = stops.map(([offset, faded]) => `<stop class="tablechart-area-stop" offset="${rounded(offset)}"${faded ? " data-faded" : ""}/>`).join("");
};

/**
 * How a mark moves to its new place with the CSS driver. factory.css has the transitions; a mark has only what it has of its own:
 * a delay and a time as shares of the move, an ease, how a text fades and whether its halo changes early.
 */
export interface Motion {
	own?: { "--_delay"?: string; "--_length"?: string; "--_ease"?: string };
	fade?: "late" | "in" | "out";
	earlyHalo?: number;

	/** The time of a path that moves frame by frame, in milliseconds, and its ease, as the transitions have them. */
	duration: number;
	delay: number;
	curve?: string;
}

export type Moving = (mark: Mark) => Motion;

const OWN = ["--_delay", "--_length", "--_ease"] as const;

/** What a mark has of its own move, as variables and attributes for factory.css; none at rest. */
const writeMotion = (element: Element, style: CSSStyleDeclaration, { own, fade, earlyHalo }: Motion): void => {
	for (const name of OWN) {
		if (own?.[name]) style.setProperty(name, own[name]);
		else style.removeProperty(name);
	}

	if (fade) element.setAttribute("data-fade", fade);
	else element.removeAttribute("data-fade");
	if (earlyHalo) element.setAttribute("data-early-halo", earlyHalo > HALO_IN ? "turn" : "");
	else element.removeAttribute("data-early-halo");
};

/** With the CSS driver, the move that runs on `plot`, which the transitions in factory.css read; none at rest. */
export const writeRunning = (plot: HTMLElement, move: { duration: number; ease: string; fades: boolean; elapsed?: number } | null): void => {
	if (move) {
		plot.setAttribute("data-moving", move.fades ? "fade" : "");
		plot.style.setProperty("--_duration", `${rounded(move.duration)}ms`);
		plot.style.setProperty("--_ease", move.ease);
		if (move.elapsed) plot.style.setProperty("--_since", `${rounded(move.elapsed)}ms`);
		else plot.style.removeProperty("--_since");
	} else {
		plot.removeAttribute("data-moving");
		plot.style.removeProperty("--_duration");
		plot.style.removeProperty("--_ease");
		plot.style.removeProperty("--_since");
	}
};

/** A number that goes onto a column: how far it has the colour it gets there, and its colours; off it, it keeps a share of 0. */
const writeOver = (style: CSSStyleDeclaration, { over, overInk }: Text): void => {
	if (over === undefined && !style.getPropertyValue("--_over")) return;
	style.setProperty("--_over", String(rounded(over ?? 0)));
	if (!overInk) return;
	style.setProperty("--_over-ink", inkCss(overInk.ink));
	style.setProperty("--_over-through", inkCss(overInk.through));
};

/** The `data-` attributes of `mark`, without those of `before` that it does not have. */
const writeData = (element: Element, mark: Mark, before: Mark | undefined): void => {
	for (const name of Object.keys(before?.data ?? {})) if (mark.data?.[name] === undefined) element.removeAttribute(`data-${name}`);
	for (const [name, value] of Object.entries(mark.data ?? {})) if (element.getAttribute(`data-${name}`) !== value) element.setAttribute(`data-${name}`, value);
};

const write = (svg: SVGSVGElement, element: Element, mark: Mark, moving: Moving | null): void => {
	if (element.getAttribute("class") !== mark.class) element.setAttribute("class", mark.class);
	writeData(element, mark, written.get(element));

	if (styles.get(element) !== mark.style) {
		element.setAttribute("style", mark.style);
		styles.set(element, mark.style);
	}

	// After the style attribute, which would replace it.
	const style = (element as HTMLElement | SVGElement).style;
	const motion = moving?.(mark);
	if (motion) writeMotion(element, style, motion);
	style.opacity = String(mark.opacity);
	style.visibility = mark.opacity > 0 ? "" : "hidden";
	if (mark.kind === "segment" && mark.ink) style.setProperty("--_edge", inkCss(mark.ink));
	if (mark.kind === "segment" && mark.mask) style.mask = `url(#${maskOf(svg, mark.mask).id})`;
	if (mark.kind === "segment") writeDraw(style, mark);
	if (mark.kind === "run") writeFade(svg, element, mark, written.get(element));

	if (mark.kind !== "text") {
		const flat = mark.kind === "run" && mark.flat;
		element.toggleAttribute("data-by-frame", !!flat);
		if (motion && flat) moveFlat(element, style, written.get(element), mark, motion);
		else if (motion) writeStyled(element, mark, style, geometryOf(mark, true), motion);
		else {
			stopMoves(element);
			set(element, geometryOf(mark));
		}
		// The JavaScript driver cuts a line short; an area, which also has a bottom, gets the clip.
		if (mark.kind === "box") style.clipPath = mark.radius ? baseClip(mark) : "";
		if (mark.kind === "run" && (motion ? !flat : mark.bottoms)) writeReveal(style, widthShown(mark));
	} else {
		if (mark.bracket) writeBracket(element, mark.bracket, mark.open ?? 1);
		else if (element.textContent !== mark.text) element.textContent = mark.text;
		if (mark.fit && mark.fit !== 1) style.setProperty("--_text-size", String(Math.round(mark.fit * 1000) / 1000));
		else style.removeProperty("--_text-size");
		// A halo that went keeps a strength of 0, so a transition can bring it back.
		if (mark.halo !== undefined || style.getPropertyValue("--_halo")) style.setProperty("--_halo", String(rounded(mark.halo ?? 0)));
		writeOver(style, mark);
		style.setProperty("--_x", `${rounded(mark.x)}px`);
		style.setProperty("--_y", `${rounded(mark.y)}px`);
		style.clipPath = mark.clip && mark.size ? clipOf(mark) : "";
	}
};

/** How long a segment is in pixels, for a bracket along its legs and its bar. */
const lengthOf = ({ x1, y1, x2, y2, bracket }: Segment): number => {
	if (!bracket) return Math.hypot(x2 - x1, y2 - y1);
	return bracket.across ? Math.abs(bracket.at - x1) + Math.abs(y2 - y1) + Math.abs(x2 - bracket.at) : Math.abs(bracket.at - y1) + Math.abs(x2 - x1) + Math.abs(y2 - bracket.at);
};

/** A line drawn from its start as far as `draw` says, as a dash in pixels (Safari does not scale a dash by `pathLength`); whole without. */
const writeDraw = (style: CSSStyleDeclaration, mark: Segment): void => {
	if (mark.draw === undefined) {
		if (style.strokeDasharray) style.strokeDasharray = "";
		return;
	}

	const length = Math.ceil(lengthOf(mark)) + 2;
	style.strokeDasharray = `${rounded(mark.draw * length)}px ${length}px`;
};

/** A label with its text in square brackets in a span of its own, which opens as far as `open` says. */
const writeBracket = (element: Element, [before, inside, after, width]: [string, string, string, number], open: number): void => {
	const span = element.querySelector<HTMLElement>(":scope > .tablechart-bracket");
	const style = (element as HTMLElement).style;

	if (!span || element.firstChild?.textContent !== before || span.textContent !== inside || element.lastChild?.textContent !== after) {
		const made = document.createElement("span");
		made.className = "tablechart-bracket";
		made.textContent = inside;
		element.replaceChildren(before, made, after);
	}

	style.setProperty("--_bracket", `${rounded(width)}px`);
	style.setProperty("--_open", String(rounded(open)));
};

/** Puts the elements of `marks` in order, at the end of `parent`. One in its place stays there, as moving it ends its transition. */
const order = (parent: Element, marks: Mark[], made: Map<string, Element>): void => {
	let next: Element | null = null;

	for (const mark of [...marks].reverse()) {
		const element = made.get(mark.key);
		if (!element) continue;
		if (element.parentNode !== parent || element.nextSibling !== next) parent.insertBefore(element, next);
		next = element;
	}
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Writes `scene`; `moving` gives each mark that changes its transition, and writes the geometry as CSS properties. A mark in
 * `coming` gets its element while it cannot be seen yet, so a transition has a start.
 */
export const paint = (canvas: Canvas, scene: Scene, moving: Moving | null = null, coming: ReadonlySet<string> | null = null): void => {
	const made = elements.get(canvas.svg) ?? new Map<string, Element>();
	elements.set(canvas.svg, made);

	if (canvas.svg.getAttribute("width") !== String(scene.width) || canvas.svg.getAttribute("height") !== String(scene.height)) {
		set(canvas.svg, { viewBox: `0 0 ${scene.width} ${scene.height}`, width: scene.width, height: scene.height });
	}

	const keys = new Set<string>();
	let added = false;

	for (const mark of scene.marks) {
		keys.add(mark.key);
		let element = made.get(mark.key);

		// A mark that cannot be seen and has no element yet does not get one, such as a name that is left out.
		if (!element && !mark.opacity && !coming?.has(mark.key)) continue;

		if (!element) {
			element = make(mark);
			made.set(mark.key, element);
			added = true;
		}

		if (written.get(element) === mark) continue;
		write(canvas.svg, element, mark, moving);
		written.set(element, mark);
	}

	// What is no longer in the scene goes; with something new, every element is put in the order of the scene again.
	for (const [key, element] of made) {
		if (keys.has(key)) continue;
		element.remove();
		fades.get(element)?.remove();
		made.delete(key);
	}

	if (!added) return;

	order(canvas.layer, scene.marks.filter((mark) => mark.kind === "text"), made);
	order(canvas.svg, scene.marks.filter((mark) => mark.kind !== "text" && !mark.into), made);
	for (const kind of new Set(scene.marks.flatMap((mark) => (mark.into ? [mark.into] : [])))) {
		order(maskOf(canvas.svg, kind), scene.marks.filter((mark) => mark.into === kind), made);
	}
};
