// Where each column of a waterfall starts and ends: a step from the running total, a total from the baseline, as published.
import type { Ask, Data, Level } from "../data";

/** The series of each kind of column, in the order of their colours and patterns. */
export const RISING = 0;
export const FALLING = 1;
export const TOTAL = 2;

/** The value of a row and whether it is a total. */
const rowOf = (data: Data, row: number): { value: number; total: boolean } => ({
	value: data.values.find((values) => values[row] !== null)?.[row] ?? 0,
	total: data.values[TOTAL]?.[row] !== null && data.values[TOTAL]?.[row] !== undefined,
});

/**
 * By series and row, as for grouped columns: a row has its level in the series of its kind only. A column that waits has no length
 * where it grows from: a step at the running total, a total at the baseline, and the closing total at the last connector, so it
 * grows down from there.
 */
export const waterfallLevels = (data: Data, ask: Ask, floor: number): Level[][] => {
	const rows = data.names.length;
	let running = 0;

	const levels = data.names.map((_name, row): Level => {
		const { value, total } = rowOf(data, row);
		const before = running;
		running = total ? value : running + value;
		const rests = ask.empty || !!ask.waiting?.(0, row);
		const closing = total && row > 0 && row === rows - 1;
		const start = total ? (closing ? before : floor) : before;
		if (rests) return { from: start, to: start };
		return total ? { from: floor, to: value } : { from: before, to: running };
	});

	return data.values.map((values) => values.map((value, row) => (value === null ? { from: floor, to: floor } : levels[row])));
};
