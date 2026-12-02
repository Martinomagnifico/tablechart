// What a figure asks for, from its attributes, its CSS and the options: the right axis, the value axis and the place of numbers.
import type { Config } from "../js/config";
import type { Ask, Data } from "./data";
import type { FactoryType } from "./types/registry";

/** The series with `data-axis="right"`, on a type with two value axes, that also has series on the left. */
export const rightSeriesOf = (data: Data, type: FactoryType): ReadonlySet<number> => {
	const right = data.series.flatMap((one, series) => (one.axis === "right" ? [series] : []));
	if (!right.length) return new Set();

	if (!type.twoAxes || right.length === data.series.length) {
		console.warn(`[Tablechart] data-axis="right" works on a column, line or area chart with series on both sides.`);
		return new Set();
	}

	return new Set(right);
};

/** `data-chart-axis` or the `axis` option: the numbers along the value axis, on the left unless it says `right`. */
export const axisOf = (figure: HTMLElement, config: Config): "left" | "right" | null => {
	const asked = figure.getAttribute("data-chart-axis") ?? (config.axis === true ? "" : config.axis || null);
	if (asked === null || asked === "false") return null;
	return asked === "right" ? "right" : "left";
};

/** `--tablechart-value-align` on the figure: `start` or `center`; `end`, the default, is none. */
export const valueAlignOf = (figure: HTMLElement): Ask["valueAlign"] => {
	const align = getComputedStyle(figure).getPropertyValue("--tablechart-value-align").trim();
	return align === "start" || align === "center" ? align : undefined;
};

/** Whether the reader asks for less motion. */
export const still = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
