// Puts a scene on the page: each mark has one element, found again by its key, and only what changed is written.
import type { Mark, MaskKind, Point, Run, Scene, Segment, Text } from "../scene";
import { inkInline, inkOf } from "../charts/common";
import { elbowPath, roundedPath, runPath, widthShown } from "./paths";
import { slicePath } from "./slice-path";
import { arrowPath, bracketPath, cutPath } from "./annotation-paths";

const SVG = "http://www.w3.org/2000/svg";

export interface Canvas {
	svg: SVGSVGElement;

	/** Over the drawing, for the texts. */
	layer: HTMLElement;
}

// A line and a diamond are paths, as their paths are written in one attribute.
const TAGS: Record<Mark["kind"], string> = { box: "rect", run: "path", point: "circle", segment: "path", arc: "path", text: "div" };

const tagOf = (mark: Mark): string => {
	if (mark.kind === "box" && mark.radius !== undefined) return "path";
	return mark.kind === "point" && mark.shape !== "circle" ? (mark.shape === "square" ? "rect" : "path") : TAGS[mark.kind];
};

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

/** Sets the attributes that changed. */
// Three decimals: in a slide deck scaled 2.3 times, two would put a part on whole pixels only to 0.01 of a pixel.
const rounded = (value: number): number => Math.round(value * 1000) / 1000;

const set = (element: Element, values: Record<string, number | string>): void => {
	for (const [name, value] of Object.entries(values)) {
		const text = typeof value === "number" ? String(rounded(value)) : value;
		if (element.getAttribute(name) !== text) element.setAttribute(name, text);
	}
};

/** Sets a property of an inline style if it changed; an empty value removes it. */
const put = (style: CSSStyleDeclaration, name: string, value: string): void => {
	if (style.getPropertyValue(name) === value) return;
	if (value) style.setProperty(name, value);
	else style.removeProperty(name);
};

/** Where a text is cut off: its clip box as an inset of its own box, which is centred on its place; none where it is not cut off. */
const clipOf = ({ x, y, clip, size, hang }: Text): string => {
	const [[left, top, width, height], [own, high]] = [clip ?? [0, 0, 0, 0], size ?? [0, 0]];
	const inset = [top - (y - high / 2), x + own / 2 - (left + width), y + high / 2 - (top + height), left - (x - own / 2)].map(rounded);
	// A number in a column is only cut off at the top and bottom; open sides keep a minus that hangs outside its box.
	if (hang) [inset[1], inset[3]] = [-own, -own];
	return inset.some((value) => value > 0) ? `inset(${inset.map((value) => `${value}px`).join(" ")})` : "";
};

/** A colour of a mark as red, green, blue and maybe alpha, in CSS. */
export const inkCss = ([red, green, blue, alpha = 1]: number[]): string => `rgb(${[red, green, blue].map(Math.round).join(" ")} / ${rounded(alpha)})`;

/** A point as a circle, a square, a diamond or a triangle of the same weight; a triangle's box is centred on its place, as published. */
const pointGeometry = ({ x, y, size, shape }: Point): Record<string, number | string> => {
	if (shape === "circle") return { cx: x, cy: y, r: size };
	if (shape === "square") return { x: x - size * 0.88, y: y - size * 0.88, width: size * 1.76, height: size * 1.76 };
	if (shape === "triangle") {
		const [across, up] = [size * 1.3 * 0.87, size * 1.3 * 0.75];
		return { d: `M${rounded(x)},${rounded(y - up)}L${rounded(x + across)},${rounded(y + up)}L${rounded(x - across)},${rounded(y + up)}Z` };
	}

	const corner = size * 1.2;
	return { d: `M${rounded(x)},${rounded(y - corner)}L${rounded(x + corner)},${rounded(y)}L${rounded(x)},${rounded(y + corner)}L${rounded(x - corner)},${rounded(y)}Z` };
};

/** Where a mark is, as the attributes of its element. */
const geometryOf = (mark: Exclude<Mark, { kind: "text" }>): Record<string, number | string> => {
	if (mark.kind === "box") return mark.radius === undefined ? { x: mark.x, y: mark.y, width: Math.max(mark.width, 0), height: Math.max(mark.height, 0) } : { d: roundedPath(mark) };
	if (mark.kind === "run") return { d: runPath(mark) || "M0,0" };
	if (mark.kind === "arc") return { d: slicePath(mark) || "M0,0" };
	if (mark.kind === "segment" && mark.elbow) return { d: elbowPath(mark, mark.elbow) };
	if (mark.kind === "segment" && mark.bracket) return { d: bracketPath(mark, mark.bracket) };
	if (mark.kind === "segment" && mark.arrow) return { d: arrowPath(mark, mark.arrow) };
	if (mark.kind === "segment" && mark.cut) return { d: cutPath(mark, mark.cut) };
	if (mark.kind === "segment") return { d: `M${rounded(mark.x1)},${rounded(mark.y1)}L${rounded(mark.x2)},${rounded(mark.y2)}` };
	return pointGeometry(mark);
};

/**
 * An area on a chart that steps is whole under a clip that opens from left to right, as in the published library. Part of the
 * way, it ends at the point it reaches; none or all of it has a little room around, for its width. Once clipped, it keeps a clip.
 */
const writeReveal = (style: CSSStyleDeclaration, reveal: number | undefined): void => {
	if (reveal === undefined && !style.clipPath) return;
	const shown = reveal ?? 1;
	const room = shown <= 0 ? 10 : shown >= 1 ? -10 : 0;
	put(style, "clip-path", `inset(-10px calc(${rounded((1 - shown) * 100)}% + ${room}px) -10px -10px)`);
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

	put((element as SVGElement).style, "fill", `url("#${gradient.id}")`);
	const series = mark.source?.series;
	if (series !== undefined) set(gradient, { "data-series": series + 1 });
	if (gradient.getAttribute("style") !== ownStyle(mark)) gradient.setAttribute("style", ownStyle(mark));
	if (before?.kind === "run" && before.fade === mark.fade && gradient.firstChild) return;

	const stops: [number, boolean][] = [...(mark.fade > 0 ? [[0, false] as [number, boolean]] : []), [mark.fade, true], ...(mark.fade < 1 ? [[1, false] as [number, boolean]] : [])];
	gradient.innerHTML = stops.map(([offset, faded]) => `<stop class="tablechart-area-stop" offset="${rounded(offset)}"${faded ? " data-faded" : ""}/>`).join("");
};

/** A number that goes onto a column: how far it has the colour it gets there, and its colours; none off it. */
const writeOver = (style: CSSStyleDeclaration, { over, overInk }: Text): void => {
	put(style, "--_over", over && overInk ? String(rounded(over)) : "");
	put(style, "--_over-ink", over && overInk ? inkCss(overInk.ink) : "");
	put(style, "--_over-through", over && overInk ? inkCss(overInk.through) : "");
};

/** The `data-` attributes of `mark`, without those of `before` that it does not have. */
const writeData = (element: Element, mark: Mark, before: Mark | undefined): void => {
	for (const name of Object.keys(before?.data ?? {})) if (mark.data?.[name] === undefined) element.removeAttribute(`data-${name}`);
	for (const [name, value] of Object.entries(mark.data ?? {})) if (element.getAttribute(`data-${name}`) !== value) element.setAttribute(`data-${name}`, value);
};

/** The inline style of a mark, without the colours of its series where tablechart.css has them by `data-series`. */
const ownStyle = ({ style, source }: Mark): string => {
	const series = source?.series;
	return series === undefined ? style : style.replace(inkOf(series), inkInline(series)).trim();
};

const write = (svg: SVGSVGElement, element: Element, mark: Mark): void => {
	if (element.getAttribute("class") !== mark.class) element.setAttribute("class", mark.class);
	writeData(element, mark, written.get(element));

	if (styles.get(element) !== mark.style) {
		element.setAttribute("style", ownStyle(mark));
		styles.set(element, mark.style);
	}

	// After the style attribute, which would replace it.
	const style = (element as HTMLElement | SVGElement).style;
	// Only a mark that is fading has an opacity of its own; one that cannot be seen is hidden by tablechart.css.
	const opacity = rounded(mark.opacity);
	put(style, "opacity", opacity > 0 && opacity < 1 ? String(opacity) : "");
	if (element.hasAttribute("data-hidden") !== !opacity) element.toggleAttribute("data-hidden", !opacity);
	if (mark.kind === "segment" && mark.ink) put(style, "--_border", inkCss(mark.ink));
	if (mark.mask) set(element, { mask: `url(#${maskOf(svg, mark.mask).id})` });
	else if (element.hasAttribute("mask")) element.removeAttribute("mask");
	if (mark.kind === "segment") writeDraw(style, mark);
	if (mark.kind === "run") writeFade(svg, element, mark, written.get(element));

	if (mark.kind !== "text") {
		set(element, geometryOf(mark));
		// A line is cut short; an area, which also has a bottom, gets the clip, except round a circle.
		if (mark.kind === "run" && mark.bottoms && !mark.polar) writeReveal(style, widthShown(mark));
	} else {
		if (mark.markup) writeMarkup(element, mark);
		else if (mark.hang && HANGING.test(mark.text)) writeHanging(element, mark.text);
		else if (element.textContent !== mark.text || element.firstElementChild) element.textContent = mark.text;
		if (mark.translation && element.getAttribute(mark.translation[0]) !== mark.translation[1]) element.setAttribute(...mark.translation);
		put(style, "--_text-size", mark.fit && mark.fit !== 1 ? String(Math.round(mark.fit * 1000) / 1000) : "");
		put(style, "--_halo", mark.halo ? String(rounded(mark.halo)) : "");
		writeOver(style, mark);
		put(style, "--_x", String(rounded(mark.x)));
		put(style, "--_y", String(rounded(mark.y)));
		put(style, "clip-path", mark.clip && mark.size ? clipOf(mark) : "");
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
		if (style.strokeDasharray && !mark.style?.includes("stroke-dasharray")) style.strokeDasharray = "";
		return;
	}

	const length = Math.ceil(lengthOf(mark)) + 2;
	put(style, "stroke-dasharray", `${rounded(mark.draw * length)}px ${length}px`);
};

// A minus right before a digit, such as in -6.1; not one before a currency sign, such as in -€6.
const HANGING = /^[-\u2212](?=\d)/;

/** A number with its minus in a span that has no width, so the digits alone are centred. */
const writeHanging = (element: Element, text: string): void => {
	if (element.textContent === text && element.firstElementChild) return;

	const minus = document.createElement("span");
	minus.className = "tablechart-hang";
	minus.textContent = text[0];
	element.replaceChildren(minus, text.slice(1));
};

// ---------------------------------------------------------------------------------------------------------------------

// The markup each label has, so it is only written again when it changes.
const markups = new WeakMap<Element, string>();

/** A label as markup, with its text in square brackets in a span of its own, which opens as far as `open` says. */
const writeMarkup = (element: Element, { text, bracket, open = 1 }: Text): void => {
	const markup = bracket ? `${bracket[0]}<span class="tablechart-bracket">${bracket[1]}</span>${bracket[2]}` : text;
	const style = (element as HTMLElement).style;

	if (markups.get(element) !== markup) {
		element.innerHTML = markup;
		markups.set(element, markup);
	}

	put(style, "--_bracket", bracket ? `${rounded(bracket[3])}px` : "");
	put(style, "--_open", bracket && open !== 1 ? String(rounded(open)) : "");
};

/** Puts the elements of `marks` in order, at the end of `parent`. One in its place stays there. */
const order = (parent: Element, marks: Mark[], made: Map<string, Element>): void => {
	// Batch brand-new detached elements into one fragment when none of `marks` are mounted yet.
	let allNew = true;
	const ready: Element[] = [];
	for (let index = 0; index < marks.length; index++) {
		const element = made.get(marks[index].key);
		if (!element) continue;
		if (element.parentNode === parent) allNew = false;
		ready.push(element);
	}

	if (allNew && ready.length > 1) {
		const fragment = document.createDocumentFragment();
		for (let index = 0; index < ready.length; index++) fragment.append(ready[index]);
		parent.append(fragment);
		return;
	}

	let next: Element | null = null;

	for (let index = ready.length - 1; index >= 0; index--) {
		const element = ready[index];
		if (element.parentNode !== parent || element.nextSibling !== next) parent.insertBefore(element, next);
		next = element;
	}
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Writes `scene`.
 */
export const paint = (canvas: Canvas, scene: Scene): void => {
	const made = elements.get(canvas.svg) ?? new Map<string, Element>();
	elements.set(canvas.svg, made);

	if (canvas.svg.getAttribute("width") !== String(scene.width) || canvas.svg.getAttribute("height") !== String(scene.height)) {
		set(canvas.svg, { viewBox: `0 0 ${scene.width} ${scene.height}`, width: scene.width, height: scene.height, preserveAspectRatio: "xMinYMin slice" });
		canvas.layer.style.setProperty("--_w", String(scene.width));
		canvas.layer.style.setProperty("--_h", String(scene.height));
	}

	const keys = new Set<string>();
	let added = false;

	for (const mark of scene.marks) {
		keys.add(mark.key);
		let element = made.get(mark.key);

		// A mark that cannot be seen and has no element yet does not get one, such as a name that is left out.
		if (!element && !mark.opacity) continue;

		if (!element) {
			element = make(mark);
			made.set(mark.key, element);
			added = true;
		}

		if (written.get(element) === mark) continue;
		write(canvas.svg, element, mark);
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
