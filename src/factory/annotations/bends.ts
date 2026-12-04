// Where each line that goes on to a label away from it bends, so no two of these lines share a part: per line its own bend.

export interface Turn {
	index: number;

	/** Where the line is, and where it meets its label, along the row or column of labels. */
	line: number;
	label: number;
}

// A line that ends this close to its label does not bend.
const STRAIGHT = 0.5;

/**
 * The order of the bends of the lines that bend, from nearest the labels: of the lines whose label is before them, the furthest first;
 * of those whose label is after them, the nearest first. So the part of one line along the labels never crosses the part of another.
 */
export const bendOrder = (turns: Turn[]): Map<number, number> => {
	const bending = turns.filter((turn) => Math.abs(turn.label - turn.line) > STRAIGHT);
	const before = bending.filter((turn) => turn.label < turn.line).sort((first, second) => second.line - first.line);
	const after = bending.filter((turn) => turn.label > turn.line).sort((first, second) => first.line - second.line);
	return new Map([...before, ...after].map((turn, slot) => [turn.index, slot]));
};

// Between two bends, in pixels.
export const BEND_STEP = 4;

/** The room the bends of `count` lines need between the labels and the plot, at least `least`. */
export const bendRoom = (count: number, least: number): number => Math.max(least, BEND_STEP * (count + 1));
