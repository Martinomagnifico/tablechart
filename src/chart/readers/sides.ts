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
	const levels = data.values.map((values) => values.map((): Level => ({ from: 0, to: 0 })));

	data.names.forEach((_name, row) => {
		const rests = (series: number) => ask.empty || ask.off.has(series) || !!ask.waiting?.(series, row);
		const size = (series: number) => (rests(series) ? 0 : Math.abs(data.values[series][row] ?? 0));
		const half = middle < 0 ? 0 : size(middle) / 2;
		if (middle >= 0) levels[middle][row] = { from: -half, to: half };
		let [left, right] = [-half, half];

		for (const series of lefts) {
			levels[series][row] = { from: left - size(series), to: left };
			left -= size(series);
		}

		for (const series of rights) {
			levels[series][row] = { from: right, to: right + size(series) };
			right += size(series);
		}
	});

	return levels;
};

/** The net share of a row: the right side minus the left side; the middle answer cancels out. */
const netOf = (data: Data, row: number, on: number[]): number => {
	const sides = sidesOf(data);
	const way = { left: -1, middle: 0, right: 1 };
	return on.reduce((net, series) => net + way[sides[series]] * Math.abs(data.values[series][row] ?? 0), 0);
};

export const divergingOf = (_figure: HTMLElement, data: Data): Data => ({ ...data, rowGroups: undefined, stack: { levels: divergingLevels, total: netOf } });
