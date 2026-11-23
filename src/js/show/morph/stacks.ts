// A part of a stack that comes or goes grows from or shrinks onto the part it stands on, so it covers neither that part nor the total.
import { PIECE_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { type Mapping, mapBox } from "./paths";
import { type Box, boxOf, marksOf, markKey, type Snapshot } from "./snapshot";

// In units of the drawing: parts closer than this touch, across the gap between them.
const TOUCH = 3;

// Not quite flat: a matrix with a scale of 0 does not animate.
const FLAT = 0.001;

/** How a part that comes or goes moves: the shift of the part under it, the edge it stands on, and from its middle to that edge. */
export interface StackMove {
	axis: number;
	shift: number;
	edge: number;
	half: number;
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

/** For each part that comes or goes, by its row and series: how it moves. */
export const stackMoves = (before: Snapshot, state: ChartState, mapping: Mapping): Map<string, StackMove> => {
	const moves = new Map<string, StackMove>();
	const axis = state.figure.dataset.chart === "bar" ? 0 : 1;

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

	// A part that goes is read in the old drawing, a part that comes in the new one; the part under it is in both.
	const add = (key: string, box: Box, element: Element | undefined, gone: boolean) => {
		const under = standsOn(key, box, gone ? new Map([...oldBoxes].filter(([other]) => both.has(other))) : both, axis);
		if (!under || !element) return;

		const was = oldBoxes.get(under.key) as Box;
		const now = newBoxes.get(under.key) as Box;
		const edgeOf = (part: Box) => part[axis] + (under.atEnd ? 0 : part[axis + 2]);
		const size = box[axis + 2];

		moves.set(stackKey(element), {
			axis,
			shift: edgeOf(now) - edgeOf(was),
			edge: box[axis] + (under.atEnd ? size : 0),
			half: under.atEnd ? size / 2 : -size / 2,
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

/** The clip of a part that is hidden down to the edge it stands on. */
export const hiddenClip = (move: StackMove): string => {
	const toEnd = move.half > 0;
	if (move.axis) return toEnd ? "inset(100% 0 0 0)" : "inset(0 0 100% 0)";
	return toEnd ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
};

/** A part flat on the edge it stands on, moved by `shift`: as a matrix in units of the drawing, after `before` (a and d, e and f). */
export const flatOn = (move: StackMove, shift: number, before = [1, 1, 0, 0]): string => {
	const [scaleX, scaleY, shiftX, shiftY] = before;
	const edge = move.edge + shift;

	if (move.axis) return `matrix(${scaleX},0,0,${scaleY * FLAT},${shiftX},${shiftY * FLAT + edge * (1 - FLAT)})`;
	return `matrix(${scaleX * FLAT},0,0,${scaleY},${shiftX * FLAT + edge * (1 - FLAT)},${shiftY})`;
};
