// The box of a column or bar: from one value to another, on whole pixels, and the part its edges are made from.
import type { EdgeInks } from "../edge-inks";
import { edgeShade } from "../shade";
import type { Part } from "./edges";

export type Rect = { x: number; y: number; width: number; height: number };

/** A box from one place on the value axis to another, at `place` across it; sideways for bars. `cut` is left off at the end of `to`. */
export const boxOf = (across: boolean, at: (value: number) => number, from: number, to: number, place: number, thickness: number, cut = 0): Rect => {
	const toward = Math.sign(at(to) - at(from));
	const [start, end] = [at(from), at(to) - toward * Math.min(cut, Math.abs(at(to) - at(from)) / 2)];
	const [low, size] = [Math.min(start, end), Math.abs(end - start)];
	return across ? { x: low, y: place, width: size, height: thickness } : { x: place, y: low, width: thickness, height: size };
};

/** A box with its sides on whole pixels, along the value axis and across it. */
export const snapBox = (box: Rect, across: boolean, snapValue: (value: number) => number, snapAcross: (value: number) => number): Rect => {
	const [snapX, snapY] = across ? [snapValue, snapAcross] : [snapAcross, snapValue];
	const [left, top] = [snapX(box.x), snapY(box.y)];
	return { x: left, y: top, width: Math.max(0, snapX(box.x + box.width) - left), height: Math.max(0, snapY(box.y + box.height) - top) };
};

/** A part for its edges, from its box: where it starts and ends along the value axis, and the cut at its end. */
export const partOf = (box: Rect, series: number, row: number, from: number, to: number, across: boolean, opacity: number): Part => {
	const [low, high] = across ? [box.x, box.x + box.width] : [box.y, box.y + box.height];
	const end = to >= from ? high : low;
	const [place, thickness] = across ? [box.y, box.height] : [box.x, box.width];
	return { series, row, from, to, cut: Math.abs(to - end), place, thickness, opacity };
};

/** The outline of a stack in the mean hue of the series that are on, if one of them needs an edge; your own edge colour comes first. */
export const outlineOf = (edges: EdgeInks | undefined, on: number[], inks: (number[] | null)[]): number[] | null => {
	const edged = on.filter((series) => inks[series]);
	if (!edges?.method || !edged.length) return null;
	const own = edged.find((series) => inks[series]?.length === 3);
	if (own !== undefined) return inks[own];
	return edgeShade(on.map((series) => edges.fills[series]), edges.text, edges.surface, edges.method);
};
