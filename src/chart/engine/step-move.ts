// A step forward on a chart that steps: what arrives comes in its slot, one after the other, as in the build. A line grows to
// its new points at an even speed, and each point and number fades in while the line grows towards it.
import type { Mark, Scene } from "../scene";

/** Per cell, its slot if it arrives at this step, else null. */
export type Arriving = (series: number, row: number) => number | null;

/** The series and row of a mark from its key, such as `bar|1|4` or `total|4`; a part it does not have is null. */
const cellOf = (key: string): [number | null, number | null] => {
	const parts = key.split("|");
	const number = (text: string | undefined) => (text && /^\d+$/.test(text) ? Number(text) : null);
	if (parts[0] === "total" || (parts[0] === "name" && parts[1] !== "end")) return [null, number(parts[1])];
	if (parts[0] === "name") return [number(parts[2]), null];
	return [number(parts[1]), number(parts[2])];
};

const presentOf = (values: (number | null)[]): number[] => values.filter((value): value is number => value !== null);

// ---------------------------------------------------------------------------------------------------------------------------------

/** Columns and bars: each mark that arrives starts `stagger` later per slot; a total or a name comes with the last part of its row. */
export const stepBars = (target: Scene, arriving: Arriving, count: number, stagger: number): Scene => {
	const rowSlot = (row: number): number | null => {
		const slots = presentOf(Array.from({ length: count }, (_one, other) => arriving(other, row)));
		return slots.length ? Math.max(...slots) : null;
	};

	// A part that does not arrive moves with its row, such as one still to come on top of a stack, and its border with it.
	const slotOf = ([series, row]: [number | null, number | null]): number | null => {
		if (row === null) return null;
		return (series !== null ? arriving(series, row) : null) ?? rowSlot(row);
	};

	// A line over the columns grows at an even speed from the first slot of its rows until the column of the last one has grown.
	const runOf = (mark: Mark, series: number): Mark => {
		const slots = presentOf(target.marks.map((other) => (other.kind === "point" && cellOf(other.key)[0] === series ? arriving(series, other.row) : null)));
		if (!slots.length) return mark;
		const [first, last] = [Math.min(...slots), Math.max(...slots)];
		return { ...mark, delay: first * stagger, length: (last - first) * stagger + 1, ease: "linear" };
	};

	return {
		...target,
		marks: target.marks.map((mark): Mark => {
			const cell = cellOf(mark.key);
			if (mark.kind === "run" && cell[0] !== null) return runOf(mark, cell[0]);
			const slot = slotOf(cell);
			return slot === null ? mark : { ...mark, delay: slot * stagger };
		}),
	};
};

/**
 * Lines and areas: a run grows from the last point it had over the rows that arrive, `stagger` per row; a point and its number
 * fade in while the line grows towards them, as on a line over columns, and a name at the end with the last point.
 */
export const stepLines = (target: Scene, arriving: Arriving, rows: number, stagger: number): Scene => {
	const arrivals = (series: number) => Array.from({ length: rows }, (_one, row) => row).filter((row) => arriving(series, row) !== null);

	// From the point before the first that arrives, or from the first row if none was there.
	const reachedAt = (series: number, row: number): number => {
		const first = arrivals(series)[0] ?? row;
		return (row - first + (first > 0 ? 1 : 0)) * stagger;
	};

	return {
		...target,
		marks: target.marks.map((mark): Mark => {
			const [series, row] = cellOf(mark.key);
			if (series === null) return mark;
			const rowsOf = arrivals(series);
			if (!rowsOf.length) return mark;
			if (mark.kind === "run") return { ...mark, length: Math.max(reachedAt(series, rowsOf[rowsOf.length - 1]), stagger), ease: "linear" };
			const at = row ?? (mark.key.startsWith("name") ? rowsOf[rowsOf.length - 1] : null);
			if (at === null || !rowsOf.includes(at)) return mark;
			return { ...mark, delay: Math.max(0, reachedAt(series, at) - stagger), length: stagger, ease: "ease" };
		}),
	};
};
