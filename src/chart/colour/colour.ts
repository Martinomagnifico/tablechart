import { type AutocontrastPart } from "../config";
import { contrastOf, goalOf, luminance, methodOf } from "./core/methods";
import { blackOrWhite, BLACK, pick, WHITE } from "./core/pick";
import { css, over, resolve, rgbOf } from "./core/rgb";

const VALUE_GOAL: [string, string, string] = ["--tablechart-value-contrast", "--tablechart-value-contrast-wcag2", "--tablechart-value-contrast-apca"];

/** Whether Tablechart adjusts this part of a chart for contrast: on unless `autocontrast` turns it off. */
export const adjusts = (figure: HTMLElement, part: AutocontrastPart): boolean =>
	!(figure.getAttribute("data-autocontrast") ?? "").split(" ").includes(part);

/**
 * Measures the colour behind a chart, as `--_surface`: the first background up from the figure that is not see-through, with
 * any see-through ones in front of it mixed in. A slide in Reveal.js has its colour in `data-background-color`, or in
 * `data-background` if that is a colour rather than an image. The gridlines get the light or dark opacity from it, as `--_grid-opacity`.
 */
export const measureSurface = (figure: HTMLElement): boolean => {
	const layers: number[][] = [];
	let color: number[] | null = null;

	for (let element: HTMLElement | null = figure; element && !color; element = element.parentElement) {
		const { background, backgroundColor } = element.dataset;
		const slide = backgroundColor || (background && CSS.supports("color", background) ? background : "");
		const layer = rgbOf(slide || getComputedStyle(element).backgroundColor);

		if (layer[3] >= 1) color = layer;
		else if (layer[3] > 0) layers.push(layer);
	}

	color ??= resolve(figure, "Canvas");

	for (const layer of layers.reverse()) color = over(layer, color);

	const measured = css(color.map(Math.round));
	const surface = resolve(figure, `var(--tablechart-surface, ${measured})`);
	figure.style.setProperty("--_grid-opacity", gridOpacityOn(surface));
	if (figure.style.getPropertyValue("--_surface") === measured) return false;
	figure.style.setProperty("--_surface", measured);
	return true;
};

/** On a dark background, a gridline needs more opacity to look as strong as on a light one (from APCA, then a bit lower). */
const gridOpacityOn = (surface: number[]): string =>
	luminance(surface.slice(0, 3)) > 0.179 ? "var(--tablechart-grid-opacity-on-light, 0.12)" : "var(--tablechart-grid-opacity-on-dark, 0.2)";

/** The background of a chart: `--tablechart-surface` if it is set, or else the measured one. */
export const surfaceOf = (figure: HTMLElement): [number, number, number, number] =>
	resolve(figure, "var(--tablechart-surface, var(--_surface, Canvas))");

/** The bar or part of a stack that a number inside it belongs to. */
export const markOf = (figure: HTMLElement, value: HTMLElement): Element | null => {
	// A number of a line inside a column takes the series of that column.
	const series = value.dataset.over ?? value.dataset.series;

	return figure.querySelector(
		`:is(.tablechart-bar, .tablechart-piece, .tablechart-slice)[data-row="${value.dataset.row}"]${series ? `[data-series="${series}"]` : ""}`
	);
};

/** The colours a chart depends on: its text and the paint of its first marks. The background is measured on its own. */
export const lookOf = (figure: HTMLElement): string =>
	[getComputedStyle(figure).color, ...[...figure.querySelectorAll(".tablechart-bar, .tablechart-piece, .tablechart-slice")].slice(0, 8).map(paintOf)].join();

/** The colour of a mark: a slice is a stroke, a bar a fill. With a pattern, the colour under it. */
export const paintOf = (mark: Element): string => {
	const plain = mark.getAttribute("data-plain");
	if (plain) return plain;
	const style = getComputedStyle(mark);
	return mark.classList.contains("tablechart-slice") ? style.stroke : style.fill;
};

/** The colour of text on a fill, chosen as for a number inside a bar. */
const inkSetup = (figure: HTMLElement) => {
	const surface = surfaceOf(figure).slice(0, 3);

	// The point where black and white have the same contrast with a colour.
	const lightSurface = luminance(surface) > 0.179;

	const own = (names: string[], fallback: number[]) => {
		const [red, green, blue, alpha] = resolve(figure, names.reduceRight((rest, name) => `var(${name}, ${rest})`, "transparent"));
		return alpha > 0 ? [red, green, blue] : fallback;
	};

	const method = methodOf(figure);
	const needed = goalOf(figure, method, VALUE_GOAL) || method.goal;
	const text = rgbOf(getComputedStyle(figure).color).slice(0, 3);
	const onDark = own(["--tablechart-value-color-on-dark", "--tablechart-value-on-dark"], lightSurface ? surface : text);
	const onLight = own(["--tablechart-value-color-on-light", "--tablechart-value-on-light"], lightSurface ? text : surface);
	return { method, needed, onDark, onLight };
};

export const inkerOf = (figure: HTMLElement): ((fill: number[]) => string) => {
	const { method, needed, onDark, onLight } = inkSetup(figure);

	return (fill) => {
		const best = contrastOf(method, onDark, fill) > contrastOf(method, onLight, fill) ? onDark : onLight;
		const { colour, fits } = pick([best, WHITE, BLACK], [fill], needed, method);
		return css(fits[0] ? colour : blackOrWhite(fill, method));
	};
};
