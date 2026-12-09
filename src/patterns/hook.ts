// Patterns are a separate import. `usePatterns` puts them here, and the build and the layout use them if they are here.
import { type Config } from "../chart/config";
import type { Series } from "../chart/public-types";

export interface Patterns {
	/** The pattern of each series, slice or kind of column, or null for a chart without patterns. */
	order: (figure: HTMLElement, config: Config, series: Series[], kind: string, rows: number) => string[] | null;

	/** Puts the patterns on the marks, the legend and the numbers, after each layout and when colours change. */
	apply: (figure: HTMLElement, svg?: SVGSVGElement | null) => void;

	/** The tile of a pattern over a fill, and one shape of it for a legend square, with the figure's sizes. */
	tile?: (figure: HTMLElement, pattern: string, fill: string, id: string, loaded: () => void) => { size: number; markup: string } | null;
	square?: (figure: HTMLElement, pattern: string, fill: string, id: string, loaded: () => void) => string | null;

	/** On paper, the patterns as vectors over the marks (`on`), or as `<pattern>` fills again. */
	paper?: (svg: SVGSVGElement, on: boolean) => void;
}

let patterns: Patterns | null = null;

/** Adds patterns, from `@martinomagnifico/tablechart/patterns`, before `init()`. */
export const usePatterns = (module: Patterns): void => {
	patterns = module;
};

export const applyPatterns = (figure: HTMLElement, svg?: SVGSVGElement | null): void => patterns?.apply(figure, svg);
