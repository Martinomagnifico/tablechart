// Charts with more rows than fit: the rows go together in groups, so a browser never has more marks than it can move.
import type { Ask, Data } from "../data";

/** At most this many boxes in a chart; tens of thousands make a phone stop responding. */
export const MOST_BOXES = 2000;

// A group of columns is at least this wide, in pixels.
const NARROWEST = 2;

/** How many rows go into one group: 1 if every row fits. `room` is the width for columns, or null for bars. */
export const groupSizeOf = (rows: number, series: number, room: number | null): number => {
	const byBoxes = Math.floor(MOST_BOXES / Math.max(series, 1));
	const byRoom = room === null ? byBoxes : Math.floor(room / NARROWEST);
	return Math.ceil(rows / Math.max(1, Math.min(byBoxes, byRoom)));
};

const sizeOf = (value: number | null): number => (value === null ? -1 : Math.abs(value));

/** The row of `rows` where `size` is largest. */
const largest = (rows: number[], size: (row: number) => number): number =>
	rows.reduce((best, row) => (size(row) > size(best) ? row : best), rows[0]);

/** The rows, in groups of `size` from the first. */
const groupsOf = (count: number, size: number): number[][] =>
	Array.from({ length: Math.ceil(count / size) }, (_group, index) => {
		const start = index * size;
		return Array.from({ length: Math.min(size, count - start) }, (_row, offset) => start + offset);
	});

/** Each group shows its tallest row: per series side by side, and in a stack the row with the largest stack, so it stays whole. */
export const compact = (data: Data, ask: Ask, size: number): Data => {
	if (size <= 1) return data;

	const groups = groupsOf(data.names.length, size);

	const names = groups.map((rows) => data.names[rows[0]]);

	if (ask.stacked) {
		const stackOf = (row: number) => data.values.reduce((sum, values, series) => (ask.off.has(series) ? sum : sum + Math.abs(values[row] ?? 0)), 0);
		const picked = groups.map((rows) => largest(rows, stackOf));
		return { ...data, pinned: undefined, names, values: data.values.map((values) => picked.map((row) => values[row])) };
	}

	// With colours by group, a group of rows has one bar.
	if (data.grouped) {
		const tallest = (row: number) => Math.max(...data.values.map((values) => sizeOf(values[row])));
		const picked = groups.map((rows) => largest(rows, tallest));
		return { ...data, pinned: undefined, names, values: data.values.map((values) => picked.map((row) => values[row])) };
	}

	return { ...data, pinned: undefined, names, values: data.values.map((values) => groups.map((rows) => values[largest(rows, (row) => sizeOf(values[row]))])) };
};

// ---------------------------------------------------------------------------------------------------------------------------------

// A group of a line or area is at most this wide, in pixels: with its lowest and highest row, two points per pixel.
const LINE_GROUP = 1;

/** How many rows of a line or area go into one group: 1 if every row has half a pixel. */
export const lineGroupSizeOf = (rows: number, room: number): number => {
	const groups = Math.max(1, Math.floor(room / LINE_GROUP));
	return rows > groups * 2 ? Math.ceil(rows / groups) : 1;
};

/** The rows of a group where `size` is lowest and highest, in the order of the table; the first row twice if none has a value. */
const lowAndHigh = (rows: number[], size: (row: number) => number | null): number[] => {
	const known = rows.filter((row) => size(row) !== null);
	if (!known.length) return [rows[0], rows[0]];

	const low = known.reduce((best, row) => ((size(row) as number) < (size(best) as number) ? row : best), known[0]);
	const high = known.reduce((best, row) => ((size(row) as number) > (size(best) as number) ? row : best), known[0]);
	return low < high ? [low, high] : [high, low];
};

/** Each group keeps its lowest and highest row: per series side by side, and in a stack those of the stack, so areas still meet. */
export const compactRuns = (data: Data, ask: Ask, size: number): Data => {
	if (size <= 1) return data;

	const groups = groupsOf(data.names.length, size);

	const names = groups.flatMap((rows) => [data.names[rows[0]], data.names[rows[rows.length - 1]]]);

	if (ask.stacked) {
		const stackOf = (row: number) => data.values.reduce((sum, values, series) => (ask.off.has(series) ? sum : sum + (values[row] ?? 0)), 0);
		const picked = groups.flatMap((rows) => lowAndHigh(rows, stackOf));
		return { ...data, pinned: undefined, names, values: data.values.map((values) => picked.map((row) => values[row])) };
	}

	return { ...data, pinned: undefined, names, values: data.values.map((values) => groups.flatMap((rows) => lowAndHigh(rows, (row) => values[row]).map((row) => values[row]))) };
};
