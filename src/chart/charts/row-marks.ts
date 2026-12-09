// The short mark at each name, at the place of its row: under columns, lines and areas, and before bars.
import type { Frame } from "../frame";
import type { Segment, Text } from "../scene";
import { baseOf, line } from "./axes";

// A baseline closer than this to the foot of the plot has the marks; further away, the foot gets a line of its own.
const NEAR = 10;

export interface RowMarksAsk {
	/** Per row, its place along the names; `foot` is the edge of the plot towards the names, `edge` the side of the names. */
	places: number[];
	foot: number;
	edge: number;
	across: boolean;
	opacity: number;
}

/**
 * A mark at each name that is shown, from the baseline to the name. If values below zero move the baseline away from the names,
 * the marks start at a line of their own at the foot of the plot.
 */
export const rowMarksOf = (frame: Frame, names: Text[], ask: RowMarksAsk): Segment[] => {
	const base = baseOf(frame, ask.across);
	const distance = ask.across ? base - ask.foot : ask.foot - base;
	const near = distance >= 0 && distance < NEAR;
	const from = near ? base : ask.foot;

	const marks = names.map((name): Segment => {
		const place = ask.places[name.row];
		const [x1, y1, x2, y2] = ask.across ? [from, place, ask.edge, place] : [place, from, place, ask.edge];
		return { ...line(`row-mark|${name.row}`, "tablechart-row-mark", x1, y1, x2, y2, name.opacity), row: name.row };
	});

	if (near) return marks;
	const foot = ask.across ? line("foot", "tablechart-rule", from, frame.top, from, frame.bottom, ask.opacity) : line("foot", "tablechart-rule", frame.left, from, frame.right, from, ask.opacity);
	return [foot, ...marks];
};
