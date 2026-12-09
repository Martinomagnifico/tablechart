// Where a trend arrow and a bracket go: clear of every number, bar and label under them, with their label on them.
import type { Area } from "./label-place";
import { areaAt, type Outward, type Reach, reachBetween } from "./outward";

// Between an annotation and what is under it; past the ends of a trend; the arrowhead; the legs of a bracket at least; in pixels.
export const CLEAR = 6;
const OVERHANG = 10;
export const HEAD = 9;
const LEG = 6;

// Between a label and its caption above it, in pixels.
const CAPTION_GAP = 3;

/** A label and its caption, as they go on the screen, and how far they reach. */
export interface Block {
	label: Area;
	caption: Area | null;
	reach: Reach;
}

export interface Sizes {
	label: [number, number];
	caption: [number, number] | null;
}

/** The label centred on a place, with its caption above it. */
export const blockAt = (outward: Outward, along: number, out: number, sizes: Sizes): Block => {
	const label = areaAt(outward, along, out, sizes.label);
	const caption: Area | null = sizes.caption && [label[0] + label[2] / 2 - sizes.caption[0] / 2, label[1] - CAPTION_GAP - sizes.caption[1], ...sizes.caption];
	const [left, top] = [Math.min(label[0], caption?.[0] ?? label[0]), caption?.[1] ?? label[1]];
	const right = Math.max(label[0] + label[2], caption ? caption[0] + caption[2] : 0);
	return { label, caption, reach: outward.reachOf([left, top, right - left, label[1] + label[3] - top]) };
};

/** How far a label at a place has to go out to clear what is under it. */
const raiseFor = (block: Block, reaches: Reach[]): number => Math.max(0, reachBetween(reaches, block.reach.from, block.reach.to) + CLEAR - block.reach.inner);

/** A straight line from one place to another, along the names and outwards. */
export interface Course {
	from: [number, number];
	to: [number, number];
}

/** Where it goes, and for a bracket, how far out its bar is. */
export interface Placed {
	course: Course;
	over: number | null;
	block: Block;
}

/** A trend arrow: over the values from the first to the last, and over each one between, with its label at `at` along it. */
export const trendCourse = (ends: [number, number], base: number, reaches: Reach[], at: number, sizes: Sizes, outward: Outward): Placed => {
	const [first, last] = ends;
	const footOf = (along: number) => Math.max(reachBetween(reaches, along - 1, along + 1), base) + CLEAR;
	const [start, end] = [footOf(first), footOf(last)];
	const lineAt = (along: number) => start + ((along - first) * (end - start)) / (last - first || 1);

	// Lifted as far as the value that is furthest over the line between, past its ends too.
	const low = Math.min(first, last) - OVERHANG;
	const high = Math.max(first, last) + OVERHANG;
	const clamp = (along: number) => Math.min(Math.max(along, low), high);
	const lift = reaches.reduce((most, reach) => (reach.to > low && reach.from < high ? Math.max(most, reach.out + CLEAR - Math.min(lineAt(clamp(reach.from)), lineAt(clamp(reach.to)))) : most), 0);

	const length = Math.hypot(last - first, end - start) || 1;
	const [unitAlong, unitOut] = [(last - first) / length, (end - start) / length];
	const from: [number, number] = [first - unitAlong * OVERHANG, start + lift - unitOut * OVERHANG];
	const to: [number, number] = [last + unitAlong * OVERHANG, end + lift + unitOut * OVERHANG];

	// The label on the line; if it would cover a number, the arrow goes further out with it.
	const placeOn = (by: number) => blockAt(outward, from[0] + (to[0] - from[0]) * at, from[1] + (to[1] - from[1]) * at + by, sizes);
	const raise = raiseFor(placeOn(0), reaches);
	return { course: { from: [from[0], from[1] + raise], to: [to[0], to[1] + raise] }, over: null, block: placeOn(raise) };
};

/** A bracket: up from one value, over all between, and down to the other, with its label on its middle. */
export const bracketCourse = (ends: [number, number], base: number, reaches: Reach[], sizes: Sizes, outward: Outward): Placed => {
	const [first, last] = ends;
	const footOf = (along: number) => Math.max(reachBetween(reaches, along - 1, along + 1), base) + CLEAR;
	const [start, end] = [footOf(first), footOf(last)];
	const over = Math.max(start + LEG, end + HEAD + LEG, reachBetween(reaches, first, last) + CLEAR);
	const middle = (first + last) / 2;
	const raise = raiseFor(blockAt(outward, middle, over, sizes), reaches);
	return { course: { from: [first, start], to: [last, end] }, over: over + raise, block: blockAt(outward, middle, over + raise, sizes) };
};
