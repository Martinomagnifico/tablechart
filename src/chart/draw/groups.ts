// A table with more rows than fit: one row per group, as on bars and columns, so a browser never has more marks than it can move.
import type { Ask, Data } from "../data";
import { groupSizeOf } from "../charts/compact";

const sizeOf = (value: number | null): number => (value === null ? -1 : Math.abs(value));

/** The rows that show: all of them, or per group the row with the largest value of any series, also of one that is off. */
export const shownRows = (data: Data, ask: Ask): number[] => {
	const size = groupSizeOf(data.names.length, data.series.length, ask.width);
	const all = data.names.map((_name, row) => row);
	if (size <= 1) return all;

	const largestOf = (row: number) => Math.max(...data.values.map((values) => sizeOf(values[row])));
	const groups = Array.from({ length: Math.ceil(all.length / size) }, (_group, index) => all.slice(index * size, (index + 1) * size));
	return groups.map((rows) => rows.reduce((best, row) => (largestOf(row) > largestOf(best) ? row : best)));
};

/** The data of only those rows, for the frame, the axes and the names. */
export const onlyRows = (data: Data, rows: number[]): Data =>
	rows.length === data.names.length
		? data
		: { ...data, pinned: undefined, names: rows.map((row) => data.names[row]), values: data.values.map((values) => rows.map((row) => values[row])), classes: rows.map((row) => data.classes[row]) };
