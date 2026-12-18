// A diverging chart, as published: a series with `data-side="left"` goes to the left of zero, the one with `data-side="middle"`
// is split in half across zero, and the others go to the right. The values stay as written; the side shows the direction.
import type { Ask, Data, Level } from "../data";

const sidesOf = (data: Data): ("left" | "middle" | "right")[] => data.series.map((one) => one.side ?? "right");

/**
 * Each side stacks outwards from zero: on the left from the series nearest the middle in the table, on the right in the order of
 * the table. A part on the left goes from its outer end to its inner end, so the part inside it counts as on top of it, with the gap
 * of a stack between them. A part that is off, or not built yet, has no length at its inner end.
 */
const divergingLevels = (data: Data, ask: Ask): Level[][] => {
	const sides = sidesOf(data);
	const middle = sides.indexOf("middle");
	const lefts = sides.flatMap((side, series) => (side === "left" ? [series] : [])).reverse();
	const rights = sides.flatMap((side, series) => (side === "right" ? [series] : []));
	const rowCount = data.names.length;
	const seriesCount = data.values.length;
	const levels: Level[][] = Array.from({ length: seriesCount }, () => new Array<Level>(rowCount));
	const offFlags = Array.from({ length: seriesCount }, (_one, series) => ask.empty || ask.off.has(series));
	const waiting = ask.waiting;

	for (let row = 0; row < rowCount; row++) {
		let half = 0;
		if (middle >= 0) {
			const size = offFlags[middle] || waiting?.(middle, row) ? 0 : Math.abs(data.values[middle][row] ?? 0);
			half = size / 2;
			levels[middle][row] = { from: -half, to: half };
		}

		let left = -half;
		for (let index = 0; index < lefts.length; index++) {
			const series = lefts[index];
			const size = offFlags[series] || waiting?.(series, row) ? 0 : Math.abs(data.values[series][row] ?? 0);
			levels[series][row] = { from: left - size, to: left };
			left -= size;
		}

		let right = half;
		for (let index = 0; index < rights.length; index++) {
			const series = rights[index];
			const size = offFlags[series] || waiting?.(series, row) ? 0 : Math.abs(data.values[series][row] ?? 0);
			levels[series][row] = { from: right, to: right + size };
			right += size;
		}
	}

	return levels;
};

/** The net share of a row: the right side minus the left side; the middle answer cancels out. */
const netOf = (data: Data, row: number, on: number[]): number => {
	const sides = sidesOf(data);
	const way = { left: -1, middle: 0, right: 1 };
	return on.reduce((net, series) => net + way[sides[series]] * Math.abs(data.values[series][row] ?? 0), 0);
};

/** The sum of the left side and of the right side of a row, both positive; the middle answer is on neither side. */
const sideSumsOf = (data: Data, row: number, on: number[]): [number | null, number | null] => {
	const sides = sidesOf(data);
	const sumOf = (side: "left" | "right") => {
		const mine = on.filter((series) => sides[series] === side);
		return mine.length ? mine.reduce((sum, series) => sum + Math.abs(data.values[series][row] ?? 0), 0) : null;
	};
	return [sumOf("left"), sumOf("right")];
};

export const divergingOf = (_figure: HTMLElement, data: Data): Data => ({ ...data, rowGroups: undefined, stack: { levels: divergingLevels, total: netOf, sides: sideSumsOf } });
