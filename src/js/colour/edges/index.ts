// A column or bar whose colour has too little contrast with the background gets an edge that has enough (WCAG 1.4.11),
// or a border in `--tablechart-bar-border-color` if that is set, whatever its contrast.
import { BAR_CLASS, PIECE_CLASS, RULE_CLASS } from "../../config";
import { short, svgEl } from "../../draw/svg";
import { adjusts, lookOf, paintOf, surfaceOf } from "../colour";
import { contrastOf, methodOf } from "../core/methods";
import { css, over, rgbOf } from "../core/rgb";
import { clearBaseline, edgeColour } from "./colours";
import { acrossGap, dashOf, EDGE_CLASS } from "./lines";
import { edgeSamples, SAMPLE } from "./samples";
import { clearSlices, edgeSlices } from "./slices";
import { snapToPixels } from "./snap";
import { BASE, endOf, neighbour, openSides } from "./sides";

const GEOMETRY = ["x", "y", "width", "height", "d"];

// ---------------------------------------------------------------------------------------------------------------------------------

// Takes away the edges of an earlier layout.
const clearEdges = (figure: HTMLElement, svg: SVGSVGElement, marks: SVGGeometryElement[], rules: SVGLineElement[]): void => {
	for (const old of svg.querySelectorAll(`clipPath[data-edge], .${EDGE_CLASS}`)) old.remove();
	clearSlices(svg);

	for (const mark of marks) {
		mark.removeAttribute("data-edge");
		if (mark.getAttribute("clip-path")?.includes("-edge-")) mark.removeAttribute("clip-path");
	}

	for (const rule of rules) {
		for (const name of ["stroke", "opacity", "stroke-width"]) rule.style.removeProperty(name);
	}

	for (const name of figure.querySelectorAll(SAMPLE)) name.removeAttribute("data-edge");
};

// A clip in the shape of the mark, so the edge, a stroke twice as wide, is inside it. Only the shape, so nothing that looks for a series finds the copy.
const clipOf = (mark: SVGGeometryElement, id: string): SVGClipPathElement => {
	const clip = svgEl("clipPath", { id, "data-edge": "" });
	const shape = svgEl(mark.tagName as "rect" | "path");

	for (const name of GEOMETRY) {
		if (mark.hasAttribute(name)) shape.setAttribute(name, mark.getAttribute(name) ?? "");
	}

	clip.append(shape);
	return clip;
};

// ---------------------------------------------------------------------------------------------------------------------------------

// The scale of a drawing on the screen when its edges were placed, to see if it changed since.
const scales = new WeakMap<SVGSVGElement, number>();
const scaleOf = (svg: SVGSVGElement): number => svg.getScreenCTM()?.a ?? 0;

// The colours each drawing had when its edges were made.
const madeWith = new WeakMap<SVGSVGElement, string>();

/** Whether the colours of the marks or the text changed since the edges were made, such as on a slide that recolours the deck. */
export const edgesOutdated = (figure: HTMLElement, svg: SVGSVGElement): boolean => madeWith.has(svg) && madeWith.get(svg) !== lookOf(figure);

/** Places the edges again if the drawing is scaled since they were placed, such as a slide deck going fullscreen, so they are on whole pixels again. */
export const refreshEdges = (figure: HTMLElement, svg: SVGSVGElement | null = figure.querySelector("svg")): void => {
	const was = svg && scales.get(svg);
	if (!svg || !was || !svg.querySelector("[data-edge]")) return;
	if (Math.abs(scaleOf(svg) / was - 1) > 0.002) edgeBars(figure, svg);
};

/** Gives an edge to each column or bar with too little contrast, but not along the baseline or a gap in a stack; `--tablechart-bar-border: none` leaves it out. */
export const edgeBars = (figure: HTMLElement, svg: SVGSVGElement | null = figure.querySelector("svg")): void => {
	if (!svg) return;
	const marks = Array.from(svg.querySelectorAll<SVGGeometryElement>(`:is(.${BAR_CLASS}, .${PIECE_CLASS}):not(g)`));
	const rules = Array.from(svg.querySelectorAll<SVGLineElement>(`line.${RULE_CLASS}`));
	const slices = svg.querySelector(".tablechart-slice");
	clearEdges(figure, svg, marks, rules);
	madeWith.set(svg, lookOf(figure));

	const style = getComputedStyle(figure);
	const pixels = svg.getBoundingClientRect().width;
	scales.set(svg, scaleOf(svg));
	// `--tablechart-bar-edge` and `-edge-width` are the names from 1.5.0.
	const setting = (name: string) =>
		style.getPropertyValue(`--tablechart-bar-border${name}`).trim() || style.getPropertyValue(`--tablechart-bar-edge${name}`).trim();

	const turnedOff = setting("") === "none";
	if (turnedOff || (!marks.length && !slices) || !pixels) return;

	// The edge is inside the bar, so the bar keeps its size: a stroke twice as wide, clipped to the bar. Its width is in pixels of
	// the page, so it grows with a chart that is scaled up, such as in a slide deck; but never thinner than a pixel of the screen.
	const unit = svg.viewBox.baseVal.width / Math.min(pixels, svg.clientWidth || pixels);
	const pixelWidth = Number.parseFloat(setting("-width")) || 1;
	const width = pixelWidth * unit * 2;
	const method = methodOf(figure);
	const needed = method.part;
	const surface = surfaceOf(figure).slice(0, 3);
	const text = rgbOf(style.color).slice(0, 3);

	// Your own edge colour, on the figure, a series or a row, comes first; else, with autocontrast, an edge only where the contrast is too low.
	const automatic = adjusts(figure, "bordercolor");

	const edgeOf = (fill: number[], element: Element): string | null => {
		const own = getComputedStyle(element).getPropertyValue("--tablechart-bar-border-color").trim();
		if (own) return own;
		if (!automatic) return null;
		const colour = edgeColour(fill, text, surface, method, needed);
		return colour && css(colour);
	};

	edgeSamples(figure, edgeOf);

	// A donut or pie has slices instead of bars, and no baseline.
	if (slices) {
		edgeSlices(figure, svg, unit, pixelWidth, edgeOf);
		return;
	}

	let defs = svg.querySelector(":scope > defs");
	const prefix = `${svg.id || `tablechart-${Math.random().toString(36).slice(2, 8)}`}-edge-`;
	let clearest = 0;
	const colours = new Map<SVGGeometryElement, string>();

	for (const [index, mark] of marks.entries()) {
		const paint = paintOf(mark);
		if (paint.startsWith("url")) continue;

		// The fill over the background, as it is seen.
		const fill = over(rgbOf(paint), surface);
		const colour = edgeOf(fill, mark);
		if (!colour) continue;

		if (!defs) {
			defs = svgEl("defs");
			svg.prepend(defs);
		}

		snapToPixels(mark, svg);
		defs.append(clipOf(mark, `${prefix}${index}`));

		mark.setAttribute("clip-path", `url(#${prefix}${index})`);
		mark.setAttribute("data-edge", "");
		mark.style.setProperty("--_edge", colour);

		// The edge as it is seen, also your own, so the baseline can be clearer than the clearest edge.
		clearest = Math.max(clearest, contrastOf(method, over(rgbOf(getComputedStyle(mark).stroke), surface), surface));
		mark.style.setProperty("--_edge-width", `${short(width)}px`);
		mark.style.setProperty("--_edge-dash", dashOf(mark, openSides(mark, rules)));
		colours.set(mark, colour);
	}

	// A gap between two parts gets the side lines of the part past it, or else of the part before it.
	for (const [mark, colour] of colours) {
		const end = endOf(mark);

		for (const side of [BASE[end], end]) {
			const next = neighbour(mark, side);
			if (!next || (side === end && colours.has(next.other))) continue;
			const line = acrossGap(mark, side, next.from, next.to, pixelWidth * unit);
			line.style.setProperty("--_edge", colour);
			mark.after(line);
		}
	}

	// The baseline is darker than the edges, as text is: 4.5:1, or Lc 60.
	if (clearest && automatic) clearBaseline(rules, surface, method, Math.max(clearest, method.text), pixelWidth);
};
