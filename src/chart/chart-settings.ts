// What a figure asks for, from its attributes, its CSS and the options: the right axis, the value axis and the place of numbers.
import type { Config } from "./config";
import type { Ask, Data } from "./data";
import type { ChartType } from "./types/registry";
import { cssVar } from "./shared/settings";

/** The series with `data-axis="right"`, on a type with two value axes, that also has series on the left. */
export const rightSeriesOf = (data: Data, type: ChartType): ReadonlySet<number> => {
	const right = data.series.flatMap((one, series) => (one.axis === "right" ? [series] : []));
	if (!right.length) return new Set();

	if (!type.twoAxes || right.length === data.series.length) {
		console.warn(`[Tablechart] data-axis="right" works on a column, line or area chart with series on both sides.`);
		return new Set();
	}

	return new Set(right);
};

/** `data-chart-axis` or the `axis` option: the numbers along the value axis, on the left unless it says `right`. */
export const axisOf = (figure: HTMLElement, config: Config, always = false): "left" | "right" | null => {
	const asked = figure.getAttribute("data-chart-axis") ?? (config.axis === true || (always && !config.axis) ? "" : config.axis || null);
	if (asked === null || asked === "false") return null;
	return asked === "right" ? "right" : "left";
};

/** `--tablechart-value-align` on the figure: `start`, `center` or `end`. */
export const valueAlignOf = (figure: HTMLElement): Ask["valueAlign"] => {
	const align = cssVar(figure, "--tablechart-value-align");
	return align === "start" || align === "center" || align === "end" ? align : undefined;
};

/** Where the numbers of columns and bars go, from `data-chart-labels` or the `labels` option; without, inside only under a line. */
export const labelsOf = (figure: HTMLElement, config: Config): Ask["labels"] => {
	const asked = figure.dataset.chartLabels;
	if (asked === "inside" || asked === "outside") return asked;
	return config.labels === "inside" ? "inside" : undefined;
};

/** The tooltip from `data-chart-tooltip`, or else the `tooltip` option. */
export const tooltipOf = (figure: HTMLElement, config: Config): Config["tooltip"] => {
	const own = figure.getAttribute("data-chart-tooltip");
	if (own === null) return config.tooltip;
	if (own === "false") return false;
	return own === "auto" || own === "crosshair" || own === "point" ? own : true;
};

// From `beforeprint` to `afterprint`: a chart that comes into view then is built at once, so a phone does not print half a build.
let printing = false;

export const printingNow = (on: boolean): void => {
	printing = on;
};

/** Whether the reader asks for less motion, or the page is printing. */
export const still = (): boolean => printing || matchMedia("print").matches || matchMedia("(prefers-reduced-motion: reduce)").matches;
