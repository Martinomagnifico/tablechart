// A part of a stack that comes or goes grows from or shrinks onto the part it stands on, so it covers neither that part nor the total.
import { PIECE_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { type Mapping, mapBox } from "./paths";
import { type Box, boxOf, marksOf, markKey, type Snapshot } from "./snapshot";

// In units of the drawing: parts closer than this touch, across the gap between them.
const TOUCH = 3;

/** How a part that comes or goes moves: the shift of the part under it, and the edge it stands on. */
export interface StackMove {
	axis: number;
	shift: number;
	edge: number;
}

// The row and series of a mark or a number, so a part and its number find the same move.
export const stackKey = (element: Element): string => `${element.getAttribute("data-row")}|${element.getAttribute("data-series")}`;

// ---------------------------------------------------------------------------------------------------------------------------------

// The part that `box` stands on, in the same row: the part whose start touches its end, or whose end touches its start.
const standsOn = (key: string, box: Box, others: Map<string, Box>, axis: number): { key: string; atEnd: boolean } | null => {
	const row = key.split("|")[2];
	let best: { key: string; atEnd: boolean; distance: number } | null = null;

	for (const [other, part] of others) {
		if (other === key || other.split("|")[2] !== row) continue;

		const atEnd = Math.abs(box[axis] + box[axis + 2] - part[axis]);
		const atStart = Math.abs(box[axis] - (part[axis] + part[axis + 2]));
		const distance = Math.min(atEnd, atStart);
		if (distance <= TOUCH && (!best || distance < best.distance)) best = { key: other, atEnd: atEnd <= atStart, distance };
	}

	return best;
};

/** 0 if the bars of a chart go across, such as on a bar or diverging chart, or a column chart shown as bars; else 1. */
export const axisOf = (state: ChartState): number =>
	state.svg.querySelector(`.${PIECE_CLASS}:is([data-grow="right"], [data-grow="left"]), .tablechart-bar:is([data-grow="right"], [data-grow="left"])`) ? 0 : 1;

/** For each part that comes or goes, by its row and series: how it moves. */
export const stackMoves = (before: Snapshot, state: ChartState, mapping: Mapping): Map<string, StackMove> => {
	const moves = new Map<string, StackMove>();
	const axis = axisOf(state);

	const oldBoxes = new Map<string, Box>();

	for (const [key, list] of before.marks) {
		const box = list[0]?.box;
		if (key.startsWith(`${PIECE_CLASS}|`) && box) oldBoxes.set(key, mapBox(box, mapping));
	}

	const newBoxes = new Map<string, Box>();
	const elements = new Map<string, Element>();

	for (const element of marksOf(state)) {
		const box = boxOf(element);
		if (!element.classList.contains(PIECE_CLASS) || !box) continue;
		newBoxes.set(markKey(element), box);
		elements.set(markKey(element), element);
	}

	const both = new Map([...newBoxes].filter(([key]) => oldBoxes.has(key)));

	// The part under a part that goes, in the old drawing. A part that also goes, such as one still shrinking from an earlier click,
	// is passed through to the part under that one.
	const goneUnder = (key: string, box: Box, seen = new Set([key])): { key: string; atEnd: boolean } | null => {
		const under = standsOn(key, box, new Map([...oldBoxes].filter(([other]) => !seen.has(other))), axis);
		if (!under || both.has(under.key)) return under;
		seen.add(under.key);
		return goneUnder(under.key, oldBoxes.get(under.key) as Box, seen);
	};

	// A part that goes is read in the old drawing, a part that comes in the new one; the part under it is in both.
	const add = (key: string, box: Box, element: Element | undefined, gone: boolean) => {
		const under = gone ? goneUnder(key, box) : standsOn(key, box, both, axis);
		if (!under || !element) return;

		const was = oldBoxes.get(under.key) as Box;
		const now = newBoxes.get(under.key) as Box;
		const edgeOf = (part: Box) => part[axis] + (under.atEnd ? 0 : part[axis + 2]);

		moves.set(stackKey(element), {
			axis,
			shift: edgeOf(now) - edgeOf(was),
			edge: gone ? edgeOf(was) : edgeOf(now),
		});
	};

	for (const [key, box] of oldBoxes) {
		if (!newBoxes.has(key)) add(key, box, before.marks.get(key)?.[0]?.element, true);
	}

	for (const [key, box] of newBoxes) {
		if (!oldBoxes.has(key)) add(key, box, elements.get(key), false);
	}

	return moves;
};

/** A box flat on the edge that a part stands on, moved by `shift`, across as wide as `box`. */
export const flatBox = (move: StackMove, shift: number, box: Box): Box => {
	const edge = move.edge + shift;
	return move.axis ? [box[0], edge, box[2], 0] : [edge, box[1], 0, box[3]];
};
