// Puts the patterns on the columns, bars and slices, on the squares of the legend, and an edge around the numbers on them.
import { adjusts, css, cssLength, markOf, type Method, methodOf, patternShade, resolve, rgbOf } from "../chart/kit";
import { shapeOf, type TileStyle, tileOf } from "./tile";

const NS = "http://www.w3.org/2000/svg";

// A waterfall has a pattern per kind of column, in this order.
const KINDS: Record<string, number> = { up: 0, down: 1, total: 2 };

// Stable names per figure, so a copy that fades out during a move still finds its pattern.
const prefixes = new WeakMap<HTMLElement, string>();
let figures = 0;

// A lighter or darker shade of the fill's own hue, opaque so the pattern keeps the colour instead of turning grey.
const paintOn = (fill: string, opacity: number, method: Method): { ink: string; opacity: number } => ({
	ink: css(patternShade(rgbOf(fill), opacity, method)),
	opacity: opacity > 0 ? 1 : 0,
});

// ---------------------------------------------------------------------------------------------------------------------------------

// Takes away the patterns of an earlier layout, so a mark has its plain colour again.
const clearPatterns = (figure: HTMLElement, svg: SVGSVGElement): void => {
	for (const pattern of svg.querySelectorAll("pattern[data-tile]")) pattern.remove();

	for (const mark of svg.querySelectorAll<SVGElement>("[data-plain]")) {
		mark.style.removeProperty(mark.classList.contains("tablechart-slice") ? "stroke" : "fill");
		mark.removeAttribute("data-plain");
	}

	for (const square of figure.querySelectorAll<HTMLElement>("[data-pattern]:not(th)")) {
		square.removeAttribute("data-pattern");
		square.style.removeProperty("--_pattern");
	}

	for (const value of figure.querySelectorAll<HTMLElement>("[data-on-pattern]")) {
		value.removeAttribute("data-on-pattern");
		value.style.removeProperty("--_under");
	}
};

// The place of a mark in the list of patterns: its slice, its kind of column on a waterfall, or else its series.
const placeOf = (figure: HTMLElement, mark: Element): number => {
	if (mark.classList.contains("tablechart-slice")) return Number(mark.getAttribute("data-slice") ?? 1) - 1;
	if (mark.hasAttribute("data-group-index")) return Number(mark.getAttribute("data-group-index")) - 1;
	if (figure.dataset.chart === "waterfall") return KINDS[mark.getAttribute("data-kind") ?? "up"] ?? 0;
	return Number(mark.getAttribute("data-series") ?? 1) - 1;
};

// The size and strength of the patterns, from the CSS variables of the figure.
const stylesOf = (figure: HTMLElement): { marks: Omit<TileStyle, "ink">; squares: number } => {
	const style = getComputedStyle(figure);
	const number = (name: string, fallback: number) => Number.parseFloat(style.getPropertyValue(name)) || fallback;
	const width = cssLength(figure, 1, "--tablechart-pattern-width", "1px") ?? 1;

	return {
		marks: {
			opacity: number("--tablechart-pattern-opacity", 0.2),
			distance: cssLength(figure, 1, "--tablechart-pattern-size", "10px") ?? 10,
			width,
			dot: width * 1.1,
		},
		squares: number("--tablechart-legend-pattern-opacity", 0.5),
	};
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Gives each column, bar or slice the pattern of its series from `data-patterns`, as a `<pattern>` of the drawing over its
 * own colour. That colour goes on the mark as `data-plain`, for its border, the colour of its numbers and the contrast check.
 */
export const applyPatterns = (figure: HTMLElement, svg: SVGSVGElement | null = figure.querySelector("svg")): void => {
	if (!svg) return;
	clearPatterns(figure, svg);

	const patterns = JSON.parse(figure.getAttribute("data-patterns") ?? "null") as string[] | null;
	const pixels = svg.getBoundingClientRect().width;
	if (!patterns || !pixels) return;

	const unit = svg.viewBox.baseVal.width / pixels;
	const styles = stylesOf(figure);
	const method = methodOf(figure);
	const again = () => applyPatterns(figure);

	if (!prefixes.has(figure)) prefixes.set(figure, `tablechart-pattern-${++figures}`);
	const prefix = prefixes.get(figure) as string;

	let defs = svg.querySelector<SVGDefsElement>(":scope > defs");
	const made = new Map<string, string>();
	const madeOfPlace = new Map<number, number>();
	const plainOfPlace = new Map<number, string>();

	for (const mark of svg.querySelectorAll<SVGElement>(":is(.tablechart-bar, .tablechart-piece):not(g), circle.tablechart-slice")) {
		const place = placeOf(figure, mark);
		const pattern = patterns[place];
		if (!pattern || pattern === "none") continue;

		// A slice is a stroke, a column or bar a fill.
		const property = mark.classList.contains("tablechart-slice") ? "stroke" : "fill";
		const plain = getComputedStyle(mark)[property];
		if (!plain || plain.startsWith("url")) continue;

		// One pattern per series and colour: a row with a class of its own can have another colour.
		const key = `${place}|${plain}`;
		let id = made.get(key);

		// Named by the series, so after a toggle a copy that fades out does not get the pattern of another series.
		if (!id) {
			const count = madeOfPlace.get(place) ?? 0;
			madeOfPlace.set(place, count + 1);
			id = `${prefix}-${place}${count ? `-${count}` : ""}`;
			const tile = tileOf(pattern, plain, { ...styles.marks, ...paintOn(plain, styles.marks.opacity, method) }, id, again);
			if (!tile) continue;

			defs ??= svg.insertBefore(document.createElementNS(NS, "defs"), svg.firstChild);
			const element = document.createElementNS(NS, "pattern");
			element.setAttribute("id", id);
			element.setAttribute("data-tile", "");
			element.setAttribute("patternUnits", "userSpaceOnUse");
			const scaled = Math.round(tile.size * unit * 100) / 100;
			element.setAttribute("width", String(scaled));
			element.setAttribute("height", String(scaled));
			element.setAttribute("viewBox", `0 0 ${tile.size} ${tile.size}`);
			element.innerHTML = tile.markup;
			defs.append(element);
			made.set(key, id);
		}

		mark.setAttribute("data-plain", plain);
		mark.style.setProperty(property, `url(#${id})`);
		if (!plainOfPlace.has(place)) plainOfPlace.set(place, plain);
	}

	// The squares of the legend: one shape of the pattern, in the colour of the series.
	const squares: [HTMLElement, number, string | undefined][] = [
		...Array.from(figure.querySelectorAll<HTMLElement>('.tablechart-name[data-place="legend"][data-swatch="box"][data-series]')).map(
			(name): [HTMLElement, number, string | undefined] => [name, Number(name.dataset.series) - 1, css(resolve(name, "var(--_sample)"))]
		),
		...Array.from(figure.querySelectorAll<HTMLElement>('.tablechart-name[data-place="legend"][data-swatch="box"][data-group-index]')).map(
			(name): [HTMLElement, number, string | undefined] => [name, Number(name.dataset.groupIndex) - 1, css(resolve(name, "var(--_sample)"))]
		),
		...Array.from(figure.querySelectorAll<HTMLElement>(".tablechart-categories span[data-slice]")).map(
			(key): [HTMLElement, number, string | undefined] => [key, Number(key.dataset.slice) - 1, undefined]
		),
	];

	for (const [square, place, sample] of squares) {
		const pattern = patterns[place];
		const fill = plainOfPlace.get(place) ?? sample;
		if (!pattern || pattern === "none" || !fill) continue;
		const image = shapeOf(pattern, fill, { ...styles.marks, ...paintOn(fill, styles.squares, method) }, `${prefix}-square-${place}`, again);
		if (!image) continue;
		square.setAttribute("data-pattern", "");
		square.style.setProperty("--_pattern", image);
	}

	// A number on a pattern gets an edge in the colour of its mark, so the pattern stops around its digits.
	if (!adjusts(figure, "texthalos")) return;

	for (const value of figure.querySelectorAll<HTMLElement>('.tablechart-value[data-place="inside"]')) {
		const plain = markOf(figure, value)?.getAttribute("data-plain");
		if (!plain) continue;
		value.setAttribute("data-on-pattern", "");
		value.style.setProperty("--_under", plain);
	}
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** The tile of `pattern` over `fill`, with the size and strength of the figure's variables. */
export const tileFor = (figure: HTMLElement, pattern: string, fill: string, id: string, loaded: () => void): { size: number; markup: string } | null => {
	const styles = stylesOf(figure);
	return tileOf(pattern, fill, { ...styles.marks, ...paintOn(fill, styles.marks.opacity, methodOf(figure)) }, id, loaded);
};

/** One shape of `pattern` for a square in the legend, as a CSS image. */
export const squareFor = (figure: HTMLElement, pattern: string, fill: string, id: string, loaded: () => void): string | null => {
	const styles = stylesOf(figure);
	return shapeOf(pattern, fill, { ...styles.marks, ...paintOn(fill, styles.squares, methodOf(figure)) }, id, loaded);
};
