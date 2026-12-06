// The name of each line just past its last point, as in the published library, pushed apart where lines end close together.
import { spread } from "../../js/layout/labels";
import type { Ask, Data } from "../data";
import type { Text } from "../scene";
import { inkOf, seriesKey, textMark } from "./common";

// The room a name takes on the right of the plot, past its width, as in the published library.
export const NAME_ROOM = 12;

export interface EndAsk {
	xs: number[];
	tops: (series: number) => number[];
	bottoms: (series: number) => number[];

	/** The width of a name, and of the number of the last row of a series, which the name starts past. */
	nameWidth: (series: number) => number;
	numberWidth: (series: number) => number;
	nameHeight: number;

	/** The last number of each line goes between its end and its name, at the height of the name: the room it takes. */
	numbers?: number;
}

/** The last row of a series with a value. */
export const lastOf = (values: (number | null)[]): number => {
	for (let row = values.length - 1; row >= 0; row--) if (values[row] !== null) return row;
	return -1;
};

/** The names at the ends of the lines: in a stack, in the middle of the band; past the numbers of the last row, which they never touch. */
export const endNamesOf = (data: Data, ask: Ask, end: EndAsk): Text[] => {
	const on = data.series.flatMap((_one, series) => (lastOf(data.values[series]) < 0 ? [] : [series]));
	const gap = end.numbers ? end.numbers : ask.stacked ? 10 : Math.max(10, ...on.filter((series) => !ask.off.has(series)).map((series) => end.numberWidth(series) / 2 + 6));

	const items = on.map((series) => {
		const row = lastOf(data.values[series]);
		const top = end.tops(series)[row];
		const y = ask.stacked ? (top + end.bottoms(series)[row]) / 2 : top;
		return { series, row, y };
	});

	return spread(items, end.nameHeight).map(({ series, row, y }) => {
		const ink = ask.nameInks?.[series] ? ` --_ink: ${ask.nameInks[series]};` : "";
		// On a chart that steps, the name comes with the last point of its line.
		const opacity = ask.off.has(series) || ask.empty || ask.waiting?.(series, row) ? 0 : 1;
		const x = end.xs[row] + gap + end.nameWidth(series) / 2;
		const stay = ask.off.has(series) && !ask.stacked;
		return { ...textMark(`name|end|${series}`, row, x, y, data.series[series].name, opacity, `${inkOf(series)}${ink}`), class: "tablechart-end-name", stay, source: { series }, ...seriesKey(data, series) };
	});
};
