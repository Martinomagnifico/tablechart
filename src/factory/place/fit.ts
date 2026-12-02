// What fits: texts that get smaller together, and names or numbers that would touch, thinned out.
import type { Box } from "../../js/layout/collision";
import type { Text } from "../scene";

// The room between two texts side by side, in pixels.
export const GAP = 4;

// Numbers of columns and bars have their own heights, so a little room is enough between two.
export const SMALL_GAP = 2;

/** The box of a text centred on `x` and `y`. */
export const boxAt = (x: number, y: number, width: number, line: number): Box => [x - width / 2, y - line / 2, width, line];

export const leftOut = (text: Text): Text => ({ ...text, opacity: 0 });

// With a little room between two texts, so they do not read as one.
const apart = (first: Box, second: Box, gap: number): boolean =>
	first[0] + first[2] + gap <= second[0] ||
	second[0] + second[2] + gap <= first[0] ||
	first[1] + first[3] <= second[1] ||
	second[1] + second[3] <= first[1];

/** The smallest step, every first, second, third or more of these boxes, at which at most `share` of the neighbours touch. */
export const stepOf = (boxes: Box[], share = 0, gap = GAP): number => {
	const touching = (step: number): number => {
		const pairs = boxes.flatMap((box, index) => (index >= step && index % step === 0 ? [!apart(boxes[index - step], box, gap)] : []));
		return pairs.length ? pairs.filter(Boolean).length / pairs.length : 0;
	};

	let step = 1;
	while (step < boxes.length && touching(step) > share) step++;
	return step;
};

/** Names under the rows: if any would touch, every second, third or more is shown, from the first, at the places they have. */
export const thinNames = (names: Text[], widthOf: (text: Text) => number, line: number): Text[] => {
	const step = stepOf(names.map((name) => boxAt(name.x, name.y, widthOf(name), line)));
	return names.map((name, index) => (index % step ? leftOut(name) : name));
};

/** How much smaller texts have to be, all together, to fit in `room`: 1 if they fit, 0 if not even at `least`. */
export const fitOf = (sizes: number[], room: number, least: number): number => {
	const fit = sizes.reduce((smallest, size) => Math.min(smallest, room / size), 1);
	return fit >= least ? fit : 0;
};
