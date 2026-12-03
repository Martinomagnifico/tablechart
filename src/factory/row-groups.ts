// A column with `data-group` on a chart with one series: each bar gets the colour of its group. Each group becomes a series with values
// in its own rows only; all of them have the same place in a row, so a row has one bar.
import { LIBRARY_NAME } from "../js/config";
import type { Data } from "./data";
import type { FactoryType } from "./types/registry";

/** The rows whose group is off; the others close up. */
export const hiddenRows = (data: Data, off: ReadonlySet<number>): ReadonlySet<number> =>
	new Set(data.names.flatMap((_name, row) => (data.values.some((values, series) => off.has(series) && values[row] !== null) ? [row] : [])));

/** Where each row is, in rows from the start: a hidden row is between the rows around it. */
export interface Slots {
	count: number;
	isOn: (row: number) => boolean;
	at: (row: number) => number;
}

export const slotsOf = (rows: number, hidden: ReadonlySet<number> = new Set()): Slots => {
	const before: number[] = [];
	let count = 0;

	for (let row = 0; row < rows; row++) {
		before.push(count);
		if (!hidden.has(row)) count++;
	}

	return { count: Math.max(count, 1), isOn: (row) => !hidden.has(row), at: (row) => before[row] };
};

const problemOf = (data: Data, type: FactoryType, kind: string, stacked: boolean): string | null => {
	if (!type.boxes) return `A ${kind} chart has no colour per group, so data-group does nothing.`;
	if (stacked) return "A stacked chart has a colour per part, so data-group does nothing.";
	return data.series.length > 1 ? "A chart with several series has a colour per series, so data-group does nothing." : null;
};

// The colour of the bars without a group: that of a chart with one series.
const PLAIN = "var(--tablechart-series-color, var(--tablechart-series-color-start, var(--tablechart-bar-color, currentColor)))";

export interface Grouped {
	data: Data;

	/** How many groups there are; a series after them has the rows without a group. Null for a chart without groups. */
	groups: number | null;
}

export const withGroups = (figure: HTMLElement, data: Data, type: FactoryType, kind: string, stacked: boolean): Grouped => {
	const { rowGroups } = data;
	if (!rowGroups) return { data, groups: null };

	const problem = problemOf(data, type, kind, stacked);
	if (problem) console.warn(`[${LIBRARY_NAME}] ${problem}`, figure);
	const names = [...new Set(rowGroups.filter(Boolean))];
	if (problem || names.length < 2) return { data, groups: null };

	const all = rowGroups.every(Boolean) ? names : [...names, ""];
	const [series, values] = [data.series[0], data.values[0]];

	// No group has the colour after the last group, so it can be that of the bars without one.
	if (all.length > names.length) figure.style.setProperty(`--tablechart-color-${all.length}`, PLAIN);

	return {
		groups: names.length,
		data: {
			...data,
			grouped: true,
			series: all.map((name) => ({ ...series, name, key: null, focus: false })),
			values: all.map((name) => values.map((value, row) => (rowGroups[row] === name ? value : null))),
			formats: all.map(() => data.formats[0]),
		},
	};
};
