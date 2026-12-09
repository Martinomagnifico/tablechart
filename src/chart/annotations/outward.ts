// Places along the names (`along`) and outwards from zero (`out`), so trend arrows and brackets are placed the same way on columns and bars.
import type { Area } from "./label-place";

/** The part of the names a mark takes, and how far out it reaches. */
export interface Reach {
	from: number;
	to: number;
	out: number;
	inner: number;
}

export interface Outward {
	across: boolean;

	/** From a place along the names and outwards to the screen, and back. */
	screen: (along: number, out: number) => [number, number];

	/** The reach of a box on the screen. */
	reachOf: (area: Area) => Reach;

	/** The size of a label along the names and outwards. */
	sizeOf: (width: number, height: number) => [number, number];
}

/** Upright, outwards is up; across, as on a bar chart, it is to the right. */
export const outwardOf = (across: boolean): Outward => ({
	across,
	screen: (along, out) => (across ? [out, along] : [along, -out]),
	reachOf: ([left, top, width, height]) => (across ? { from: top, to: top + height, out: left + width, inner: left } : { from: left, to: left + width, out: -top, inner: -(top + height) }),
	sizeOf: (width, height) => (across ? [height, width] : [width, height]),
});

/** The box on the screen of a label centred at a place along the names and outwards. */
export const areaAt = (outward: Outward, along: number, out: number, [width, height]: [number, number]): Area => {
	const [x, y] = outward.screen(along, out);
	return [x - width / 2, y - height / 2, width, height];
};

/** How far out the marks reach between two places along the names. */
export const reachBetween = (reaches: Reach[], from: number, to: number): number =>
	reaches.reduce((most, reach) => (reach.to > Math.min(from, to) && reach.from < Math.max(from, to) ? Math.max(most, reach.out) : most), Number.NEGATIVE_INFINITY);
