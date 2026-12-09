// Where each line that goes on to a label away from it bends, so no two of these lines share a part: per line its own bend.

export interface Turn {
	index: number;

	/** Where the line is, and where it meets its label, along the row or column of labels. */
	line: number;
	label: number;
}

// A line that ends this close to its label does not bend.
const STRAIGHT = 0.5;

/** A bend of its own: its place among the bends of the lines it would share a part with, and how many those are. */
export interface Slot {
	slot: number;
	count: number;
}

const spanOf = (turn: Turn): [number, number] => [Math.min(turn.line, turn.label), Math.max(turn.line, turn.label)];

/** The lines that bend, in groups whose parts along the labels overlap, so they would share a part at one bend. */
const groupsOf = (bending: Turn[]): Turn[][] => {
	const sorted = [...bending].sort((first, second) => spanOf(first)[0] - spanOf(second)[0]);
	const groups: Turn[][] = [];
	let reach = Number.NEGATIVE_INFINITY;

	for (const turn of sorted) {
		const [start, end] = spanOf(turn);
		if (groups.length && start <= reach) {
			groups[groups.length - 1].push(turn);
			reach = Math.max(reach, end);
		} else {
			groups.push([turn]);
			reach = end;
		}
	}

	return groups;
};

/**
 * The bends of lines that would share a part, from nearest the labels: of the lines whose label is before them, the furthest first;
 * of those whose label is after them, the nearest first. So the part of one line along the labels never crosses that of another.
 * A line that shares no part with another has the middle bend, and is not in the map.
 */
export const bendOrder = (turns: Turn[]): Map<number, Slot> => {
	const bending = turns.filter((turn) => Math.abs(turn.label - turn.line) > STRAIGHT);
	const slots = new Map<number, Slot>();

	for (const group of groupsOf(bending)) {
		if (group.length < 2) continue;
		const before = group.filter((turn) => turn.label < turn.line).sort((first, second) => second.line - first.line);
		const after = group.filter((turn) => turn.label > turn.line).sort((first, second) => first.line - second.line);
		for (const [slot, turn] of [...before, ...after].entries()) slots.set(turn.index, { slot, count: group.length });
	}

	return slots;
};

// Between two bends, in pixels.
export const BEND_STEP = 4;

/** The room the bends of `count` lines need between the labels and the plot, at least `least`. */
export const bendRoom = (count: number, least: number): number => Math.max(least, BEND_STEP * (count + 1));
