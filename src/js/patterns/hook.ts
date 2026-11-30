// Patterns are a separate import. `usePatterns` puts them here, and the build and the layout use them if they are here.
import { type Config, LIBRARY_NAME } from "../config";
import type { Series } from "../types";

export interface Patterns {
	/** The pattern of each series, slice or kind of column, or null for a chart without patterns. */
	order: (figure: HTMLElement, config: Config, series: Series[], kind: string, rows: number) => string[] | null;

	/** Puts the patterns on the marks, the legend and the numbers, after each layout and when colours change. */
	apply: (figure: HTMLElement, svg?: SVGSVGElement | null) => void;

	/** For the factory: the tile of a pattern over a fill, and one shape of it for a legend square, with the figure's sizes. */
	tile?: (figure: HTMLElement, pattern: string, fill: string, id: string, loaded: () => void) => { size: number; markup: string } | null;
	square?: (figure: HTMLElement, pattern: string, fill: string, id: string, loaded: () => void) => string | null;
}

let patterns: Patterns | null = null;
let warned = false;

/** Adds patterns, from `@martinomagnifico/tablechart/patterns`, before `init()`. */
export const usePatterns = (module: Patterns): void => {
	patterns = module;
};

/** The order of the patterns of a chart; with patterns asked for but not added, a warning, once per page. */
export const patternOrder = (figure: HTMLElement, config: Config, series: Series[], kind: string, rows: number): string[] | null => {
	if (patterns) return patterns.order(figure, config, series, kind, rows);

	const asked = config.patterns || figure.closest("[data-chart-patterns]") || series.some((one) => one.pattern);

	if (asked && !warned) {
		warned = true;
		console.warn(`[${LIBRARY_NAME}] Patterns need @martinomagnifico/tablechart/patterns, added with usePatterns() before init().`, figure);
	}

	return null;
};

export const applyPatterns = (figure: HTMLElement, svg?: SVGSVGElement | null): void => patterns?.apply(figure, svg);
