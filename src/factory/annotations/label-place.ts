// Where a label on its line goes: the first of its places that covers nothing, or else the one that covers least. It never covers
// another label; a number under it is left out.
import { crossesLines, type LinePath } from "../place/obstacles";
import type { Scene, Text } from "../scene";

/** A box as left, top, width and height. */
export type Area = [number, number, number, number];

// Between a label and its line, in pixels.
export const LABEL_GAP = 4;

export const touches = (one: Area, other: Area): boolean =>
	one[0] < other[0] + other[2] && other[0] < one[0] + one[2] && one[1] < other[1] + other[3] && other[1] < one[1] + one[3];

/** What a label keeps clear of: the other labels, the numbers, points, lines and bars, and the chart it stays in. */
export interface Crowd {
	labels: Area[];
	values: Map<string, Area>;
	points: Area[];
	boxes: Area[];
	lines: LinePath[];
	bounds: Area;
}

/** The marks of a scene that a label keeps clear of, with the numbers as `values`. */
export const crowdOf = (scene: Scene, values: Map<string, Area>): Crowd => {
	const shown = scene.marks.filter((mark) => mark.opacity > 0);

	return {
		labels: [],
		values,
		points: shown.flatMap((mark): Area[] => (mark.kind === "point" ? [[mark.x - mark.size - 1, mark.y - mark.size - 1, 2 * mark.size + 2, 2 * mark.size + 2]] : [])),
		boxes: shown.flatMap((mark): Area[] => (mark.kind === "box" && !mark.into && mark.width > 0 && mark.height > 0 ? [[mark.x, mark.y, mark.width, mark.height]] : [])),
		lines: shown.flatMap((mark): LinePath[] => (mark.kind === "run" && !mark.bottoms ? [{ xs: mark.xs, tops: mark.tops, gaps: mark.gaps }] : [])),
		bounds: [0, 0, scene.width, scene.height],
	};
};

const inside = (area: Area, [left, top, width, height]: Area): boolean =>
	area[0] >= left && area[1] >= top && area[0] + area[2] <= left + width && area[1] + area[3] <= top + height;

const count = (area: Area, others: Iterable<Area>): number => [...others].filter((other) => touches(area, other)).length;

/** How much a place covers: numbers most, then lines and points, then bars; none where it would cover a label or leave the chart. */
const costOf = (area: Area, crowd: Crowd): number => {
	if (!inside(area, crowd.bounds) || count(area, crowd.labels)) return Number.POSITIVE_INFINITY;
	return count(area, crowd.values.values()) * 10 + (crossesLines(area, crowd.lines) ? 5 : 0) + count(area, crowd.points) * 5 + count(area, crowd.boxes);
};

/** The place that covers least, the first of those that cover nothing; null where every place would cover a label. */
export const bestPlace = (places: Area[], crowd: Crowd): Area | null => {
	let best: Area | null = null;
	let lowest = Number.POSITIVE_INFINITY;

	for (const place of places) {
		const cost = costOf(place, crowd);
		if (cost < lowest) [best, lowest] = [place, cost];
		if (cost === 0) break;
	}

	return best;
};

/** The places of a label on a line across the chart: on the line at its right end, above it, below it, and the same at its left end. */
export const acrossPlaces = (at: number, left: number, right: number, [width, height]: [number, number]): Area[] =>
	[right - width, left].flatMap((start): Area[] => [
		[start, at - height / 2, width, height],
		[start, at - height - LABEL_GAP, width, height],
		[start, at + LABEL_GAP, width, height],
	]);

/** The box of a text, with its size. */
export const textArea = (text: Text, [width, height]: [number, number]): Area => [text.x - width / 2, text.y - height / 2, width, height];
