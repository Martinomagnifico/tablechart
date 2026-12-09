// A cut of a break at a build: its hole is there as its column starts, so the column grows through it; its edges come once it is done.
import type { Mark } from "../scene";

// The edges of a cut fade in over this share of the time of a column.
const EDGES_FADE = 0.3;

/** The mark with its time in the build, if it is part of a cut through a column that starts at `start` and takes `span`. */
export const cutInBuild = (mark: Mark, start: number, span: number): Mark | null => {
	// The mask that has the holes is there at once, or what it masks would not show.
	if (mark.key === "break|all") return { ...mark, delay: 0, length: 1e-6 };
	if (mark.key.startsWith("break-band|")) return { ...mark, delay: start, length: 1e-6 };
	if (mark.key.startsWith("break|")) return { ...mark, delay: start + span, length: span * EDGES_FADE };
	return null;
};
