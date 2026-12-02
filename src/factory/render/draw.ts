// Puts a scene on the page: each mark has one element, found again by its key, and only what changed is written.
import type { Mark, Point, Scene, Text } from "../scene";
import { arcPath, runPath } from "./paths";
import { animateValue, stopAnimations } from "./smil";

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

// The style of a mark as written, so a new one, such as names that get smaller, replaces it.
const styles = new WeakMap<Element, string>();

const make = (mark: Mark): Element =>
	mark.kind === "text" ? document.createElement("div") : document.createElementNS(SVG, tagOf(mark));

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

/** Where a mark is, as the attributes (or CSS properties) of its element; `whole` draws all of a line that sweeps in, for a clip. */
const geometryOf = (mark: Exclude<Mark, { kind: "text" }>, whole = false): Record<string, number | string> => {
	if (mark.kind === "box") return { x: mark.x, y: mark.y, width: Math.max(mark.width, 0), height: Math.max(mark.height, 0) };
	if (mark.kind === "run") return { d: runPath(whole ? { ...mark, reveal: undefined } : mark) || "M0,0" };
	if (mark.kind === "arc") return { d: arcPath(mark) || "M0,0" };
	if (mark.kind === "segment") return { d: `M${rounded(mark.x1)},${rounded(mark.y1)}L${rounded(mark.x2)},${rounded(mark.y2)}` };
	return pointGeometry(mark);
};

// Whether a browser takes a property of the geometry in CSS: Safari has no `d`, so a path keeps its attribute there and does not move.
const inCss = new Map<string, boolean>();

const takesCss = (name: string, value: string): boolean => {
	if (!inCss.has(name)) inCss.set(name, typeof CSS !== "undefined" && CSS.supports(name, value));
	return inCss.get(name) as boolean;
};

// Without CSS paths, the points of a line move as their line does, with an `<animate>`, so both turn round alike.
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

/** Whether a mark moves with an `<animate>`: a point, where its line has to. */
const animated = (mark: Mark): boolean => mark.kind === "point" && !takesCss("d", PATH);

/**
 * The transition of a mark. One that moves with an `<animate>` only fades in CSS: its geometry is also CSS in Safari, and a
 * transition would chase the animation, so the point lags behind its line.
 */
const transitionOf = (mark: Mark, motion: Motion): string =>
	animated(mark) ? motion.transition.replace(/^all (.*)$/, "opacity $1, visibility $1") : motion.transition;

/** The geometry as CSS properties, which a transition can move: lengths in pixels, a path as `path()`, or else an `<animate>`. */
const writeStyled = (element: Element, mark: Mark, style: CSSStyleDeclaration, geometry: Record<string, number | string>, motion: Motion): void => {
	const viaAnimate = animated(mark);

	for (const [name, value] of Object.entries(geometry)) {
		const css = typeof value === "number" ? `${rounded(value)}px` : `path("${value}")`;
		const text = typeof value === "number" ? String(rounded(value)) : value;
		if (!viaAnimate && takesCss(name, css)) style.setProperty(name, css);
		else animateValue(element, name, text, motion.duration, motion.delay, motion.curve);
	}
};

/** How a mark moves to its new place with the CSS driver: the `transition` of its element, and the time of a path that moves. */
export interface Motion {
	transition: string;
	duration: number;
	delay: number;

	/** The CSS ease of the move, so a path that moves with an `<animate>` eases alike. */
	curve?: string;
}

export type Moving = (mark: Mark) => Motion;

const write = (element: Element, mark: Mark, moving: Moving | null): void => {
	if (element.getAttribute("class") !== mark.class) element.setAttribute("class", mark.class);

	if (styles.get(element) !== mark.style) {
		element.setAttribute("style", mark.style);
		styles.set(element, mark.style);
	}

	// After the style attribute, which would replace it.
	const style = (element as HTMLElement | SVGElement).style;
	const motion = moving?.(mark);
	if (motion) style.transition = transitionOf(mark, motion);
	style.opacity = String(mark.opacity);
	style.visibility = mark.opacity > 0 ? "" : "hidden";
	if (mark.kind === "segment" && mark.ink) style.setProperty("--_edge", inkCss(mark.ink));

	if (mark.kind !== "text") {
		if (motion) writeStyled(element, mark, style, geometryOf(mark, true), motion);
		else {
			// A frozen `<animate>` would still show where the last move ended, and be taken as the start of the next one.
			stopAnimations(element);
			set(element, geometryOf(mark));
		}
		// The JavaScript driver cuts a line short; an area, which also has a bottom, gets the clip.
		if (mark.kind === "run" && (motion || mark.bottoms)) writeReveal(style, mark.reveal);
	} else {
		if (element.textContent !== mark.text) element.textContent = mark.text;
		if (mark.fit) style.setProperty("--tf-fit", String(mark.fit));
		else style.removeProperty("--tf-fit");
		// A halo that went keeps a strength of 0, so a transition can bring it back.
		if (mark.halo !== undefined || style.getPropertyValue("--tf-halo")) style.setProperty("--tf-halo", String(rounded(mark.halo ?? 0)));
		style.transform = `translate(${mark.x}px, ${mark.y}px) translate(-50%, -50%)`;
		style.clipPath = mark.clip && mark.size ? clipOf(mark) : "";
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
		write(element, mark, moving);
		written.set(element, mark);
	}

	// What is no longer in the scene goes; with something new, every element is put in the order of the scene again.
	for (const [key, element] of made) {
		if (keys.has(key)) continue;
		element.remove();
		made.delete(key);
	}

	if (!added) return;

	for (const mark of scene.marks) {
		const element = made.get(mark.key);
		if (element) (mark.kind === "text" ? canvas.layer : canvas.svg).append(element);
	}
};
