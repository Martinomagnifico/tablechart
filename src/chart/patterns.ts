// Patterns on columns and bars, from the separate patterns import: `usePatterns(patterns)`, as for the published library.
import type { Config } from "./config";
import { css, resolve } from "./colour/core/rgb";
import type { Patterns } from "../patterns/hook";
import { inkOf } from "./charts/common";
import type { Data } from "./data";
import type { ChartType } from "./types/registry";

const SVG = "http://www.w3.org/2000/svg";

let module: Patterns | null = null;

/** Adds the patterns, before the charts are made. */
export const usePatterns = (patterns: Patterns): void => {
	module = patterns;
};

// Stable names per figure, so a pattern keeps its id when the tiles are made again.
const prefixes = new WeakMap<HTMLElement, string>();
let figures = 0;

/** The pattern of each series, or null for a chart without patterns: `data-pattern` on a header, then `data-chart-patterns`, then the `patterns` option. */
export const patternsOf = (figure: HTMLElement, data: Data, type: ChartType, config: Config): string[] | null => {
	if (!module?.tile || (!type.boxes && !type.slices)) return null;
	return module.order(figure, config, data.series, type.boxes ?? "slice", data.names.length);
};

/** On paper, the patterns as vectors (`on`), as Chrome makes a picture of a `<pattern>`; or as fills again. */
export const paperPatterns = (svg: SVGSVGElement, on: boolean): void => module?.paper?.(svg, on);

/** The id of the `<pattern>` of a series, for `fill: url(#…)`. */
export const patternId = (figure: HTMLElement, series: number): string => {
	if (!prefixes.has(figure)) prefixes.set(figure, `tf-pattern-${++figures}`);
	return `${prefixes.get(figure)}-${series}`;
};

/** The colour of each series, measured in the layer, where the series colours are defined. */
const fillsOf = (layer: HTMLElement, count: number): string[] => {
	const probe = document.createElement("span");
	layer.append(probe);

	const fills = Array.from({ length: count }, (_one, series) => {
		probe.setAttribute("style", inkOf(series));
		return css(resolve(probe, "var(--_color)"));
	});

	probe.remove();
	return fills;
};

/**
 * Makes a `<pattern>` per series in the drawing, over the colour of its series, and gives each legend square one shape of it.
 * Made again after a switch between light and dark, and once an own image has loaded.
 */
export const paintPatterns = (figure: HTMLElement, svg: SVGSVGElement, layer: HTMLElement, legend: HTMLElement | null, patterns: string[]): void => {
	if (!module?.tile) return;
	const fills = fillsOf(layer, patterns.length);
	const again = () => paintPatterns(figure, svg, layer, legend, patterns);
	let defs = svg.querySelector<SVGDefsElement>(":scope > defs");
	defs?.replaceChildren();
	for (const series of patterns.keys()) svg.style.removeProperty(`--_pattern-${series + 1}`);

	patterns.forEach((pattern, series) => {
		if (pattern === "none") return;
		const id = patternId(figure, series);
		const tile = module?.tile?.(figure, pattern, fills[series], id, again);
		if (!tile) return;

		defs ??= svg.insertBefore(document.createElementNS(SVG, "defs"), svg.firstChild);
		const element = document.createElementNS(SVG, "pattern");
		const attributes = { id, patternUnits: "userSpaceOnUse", width: String(tile.size), height: String(tile.size), viewBox: `0 0 ${tile.size} ${tile.size}` };
		for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
		element.innerHTML = tile.markup;
		defs.append(element);
		svg.style.setProperty(`--_pattern-${series + 1}`, `url("#${id}")`);

		// The square of the legend: one shape of the pattern, in the colour of the series.
		const square = legend?.children[series] as HTMLElement | undefined;
		const image = module?.square?.(figure, pattern, fills[series], `${id}-square`, again);
		if (square && image) square.style.setProperty("--_square", image);
		square?.toggleAttribute("data-pattern", !!image);
	});
};
