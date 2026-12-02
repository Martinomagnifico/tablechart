// The size of numbers that get smaller together: as large as it can be without one that touches a bar or another number.
import { avoidCollisions, type Box, MOST_LABELS } from "../../js/layout/collision";

// The sizes tried, from full size down to the least that is still easy to read.
const SIZES = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6];

/** The largest size at which the numbers (`boxesAt` a size) are clear of `bars` and of each other, or null if there is none. */
export const clearFit = (boxesAt: (size: number) => Box[], bars: Box[], frame: Box): number | null => {
	const found = SIZES.find((size) => {
		const boxes = boxesAt(size);
		return boxes.length <= MOST_LABELS && avoidCollisions(boxes.map((box) => [box]), bars, frame).every((place) => place !== null);
	});

	return found ?? null;
};
