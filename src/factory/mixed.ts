// A chart of two types: a series with `data-chart="line"` on its header is a line over the columns, as in the published library.
import type { Config } from "../js/config";
import type { Data } from "./data";
import { withLineStyles } from "./line-styles";
import type { FactoryType } from "./types/registry";

/** The series drawn as lines over the marks; with a warning, as published, where a chart cannot have them. */
export const lineSeriesOf = (data: Data, type: FactoryType, kind: string): ReadonlySet<number> => {
	const asked = data.series.flatMap((one, series) => (one.chart === "line" ? [series] : []));
	if (!asked.length || type.lines) return new Set();

	const problem = !type.mixes
		? `A ${kind} chart cannot draw a series as a line.`
		: asked.length === data.series.length
			? `Every series has data-chart="line", so the chart is a line chart: set data-chart="line" on the figure.`
			: null;

	if (problem) console.warn(`[Tablechart] ${problem}`);
	return problem ? new Set() : new Set(asked);
};

/** The look of each line, from the headers, `data-chart-lines` or the `lines` option: of every series of a line chart, else of the lines only. */
export const withLooks = (figure: HTMLElement, data: Data, type: FactoryType, lines: ReadonlySet<number>, config: Config): Data => {
	if (type.lines) return { ...data, series: withLineStyles(figure, data.series, config.lines) };
	const looks = withLineStyles(figure, data.series.filter((_one, series) => lines.has(series)), config.lines);
	let next = 0;
	const series = data.series.map((one, index) => (lines.has(index) ? looks[next++] : { ...one, chart: null }));
	return { ...data, series };
};
