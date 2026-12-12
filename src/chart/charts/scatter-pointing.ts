// The tooltip of a scatter chart, as published: the marker nearest the pointer, and the names of every marker at its place.
import type { Data } from "../data";
import type { Area } from "../interaction/rows";
import type { TipKey, TipRow } from "../interaction/tip-content";
import type { Point, Scene, Text } from "../scene";

// A pointer this many pixels from the edge of a marker is still on it.
const REACH = 6;

// On a large chart with merged markers, the tooltip names this many other rows, and counts the rest.
const MERGED_NAMED = 2;

const markersOf = (scene: Scene): Point[] => scene.marks.filter((mark): mark is Point => mark.kind === "point" && mark.opacity > 0 && mark.source?.row !== undefined);

/** The box of each marker that shows, by its row. */
export const markerAreas = (scene: Scene): Map<number, Area> =>
	new Map(markersOf(scene).map(({ x, y, size, source }) => [source?.row ?? 0, { left: x - size, top: y - size, right: x + size, bottom: y + size }]));

/** The marker nearest (x, y), within a few pixels of its edge; of two as near, the smaller one, which is on top. */
export const markerAt = (scene: Scene, x: number, y: number): number | null => {
	let [best, near]: [Point | null, number] = [null, REACH];

	for (const marker of markersOf(scene)) {
		const distance = Math.max(Math.hypot(marker.x - x, marker.y - y) - marker.size, 0);

		if (distance < near || (distance === near && best && marker.size < best.size)) {
			[best, near] = [marker, distance];
		}
	}

	return best?.source?.row ?? null;
};

interface TipAsk {
	off: ReadonlySet<number>;
	title: (row: number) => string;
	keyOf: (series: number) => TipKey | undefined;
	scene?: Scene;
}

/** The rows merged into the marker of `row` on a large chart, or none. */
const mergedOf = (scene: Scene | undefined, row: number): number[] =>
	scene?.marks.find((mark): mark is Point => mark.kind === "point" && mark.source?.row === row)?.merged ?? [];

/**
 * The names of the markers at the place of `row` whose group is on: the one shown on the chart first, then in the order of the table.
 * With groups, each name has the key of its group.
 */
export const markerTip = (data: Data, row: number, { off, title, keyOf, scene }: TipAsk): TipRow | null => {
	const points = data.points;
	if (!points) return null;
	const groupOf = (other: number) => data.values.findIndex((values) => values[other] !== null);
	const here = (other: number) => points.x[other] === points.x[row] && points.y[other] === points.y[row] && groupOf(other) >= 0 && !off.has(groupOf(other));
	const same = data.names.flatMap((_name, other) => (other === row || here(other) ? [other] : []));
	const size = (other: number) => Math.abs(points.size?.[other] ?? 0);
	const shown = same.reduce((best, other) => (size(other) > size(best) ? other : best), same[0]);
	const merged = mergedOf(scene, shown);
	const others = [...same.filter((other) => other !== shown), ...merged.filter((other) => !same.includes(other))];

	// With merged markers, the others can be thousands: two get their names, and a note counts the rest.
	const named = merged.length ? others.slice(0, MERGED_NAMED) : others;
	const note = named.length < others.length ? `+${others.length - named.length}` : undefined;
	const [first, rest] = [shown, named];
	if (data.series.length > 1) return { title: "", lines: [first, ...rest].map((other) => ({ name: title(other), value: "", key: keyOf(groupOf(other)) })), note };
	return { title: title(first), lines: rest.map((other) => ({ name: title(other), value: "" })), note };
};

/** Whether a marker that shows has no name beside it, and no name at its place that counts it. */
export const leavesNamesOut = (scene: Scene): boolean => {
	const shown = new Set(markersOf(scene).map((marker) => marker.source?.row));
	return scene.marks.some((mark): mark is Text => mark.kind === "text" && mark.key.startsWith("name|") && !mark.opacity && mark.data?.same === undefined && shown.has(mark.source?.row));
};
