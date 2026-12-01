// The number of each part of a stacked line or area, in the middle of its band, as in the published library.
import type { Box } from "../../js/layout/collision";
import { overlaps } from "../../js/layout/collision";

export interface MiddleAsk {
	xs: number[];
	band: number;
	height: number;

	/** Half the width of a point, with its stroke. */
	point: number;

	/** Per series: the tops and bottoms of its band, and its values; `on` says which series are on. */
	tops: number[][];
	bottoms: number[][];
	values: (number | null)[][];
	on: number[];
}

// A number at the first or last row moves inwards by half its width and this much, clear of the names.
const INWARDS = 4;

/** The middle of the band of a part, and whether its number has room there. */
export const middleOf = (ask: MiddleAsk, series: number, row: number, width: number): { x: number; y: number; room: boolean } => {
	const last = ask.xs.length - 1;
	const [top, bottom] = [ask.tops[series][row], ask.bottoms[series][row]];
	const y = (top + bottom) / 2;
	const inwards = width / 2 + INWARDS;
	const x = ask.xs[row] + (last > 0 && row === 0 ? inwards : last > 0 && row === last ? -inwards : 0);

	const box: Box = [ask.xs[row] - width / 2, y - ask.height / 2, width, ask.height];
	const value = ask.values[series][row] ?? 0;

	// A part below zero lies over the part under it, so its number would cover that one's.
	const over = series !== ask.on[0] && value < 0;
	const covers = row > 0 && row < last && ask.on.some((other) => ask.values[other][row] !== null && overlaps([ask.xs[row] - ask.point, ask.tops[other][row] - ask.point, 2 * ask.point, 2 * ask.point], box));
	const room = width <= ask.band - 4 && !over && !covers && Math.abs(bottom - top) >= ask.height * 1.2;
	return { x, y, room };
};
