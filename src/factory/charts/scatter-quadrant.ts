// A scatter chart in four, as published: a line across and a line up, at `data-x` and `data-y` (a number, `mean` or `median` of
// that column) or else in the middle of the axes, and the name of each quadrant in its outer corner. It is there from the start.
import { line, plainOf, textHeight, textWidth } from "../kit";
import type { Box } from "../../js/layout/collision";
import type { Data } from "../data";
import type { Segment, Text } from "../scene";
import type { ScatterFrame } from "./scatter-frame";

// Between a corner name and the axes, in pixels.
const INSET = 6;

export interface QuadrantMarks {
	lines: Segment[];
	corners: Text[];

	/** The boxes of the corner names, which the names of the markers keep clear of. */
	boxes: Box[];
}

/** A number, `mean` or `median` of `values`; null for anything else, which puts the line in the middle. */
const valueOf = (asked: string | null, values: number[]): number | null => {
	if (!asked) return null;
	if (asked === "mean") return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

	if (asked === "median") {
		const sorted = [...values].sort((first, second) => first - second);
		const half = sorted.length / 2;
		return sorted.length ? (sorted.length % 2 ? sorted[Math.floor(half)] : (sorted[half - 1] + sorted[half]) / 2) : null;
	}

	const value = Number.parseFloat(asked);
	return Number.isFinite(value) ? value : null;
};

export const quadrantOf = (data: Data, frame: ScatterFrame, layer: Element): QuadrantMarks => {
	const quadrant = data.points?.quadrant;
	if (!quadrant || !data.points) return { lines: [], corners: [], boxes: [] };

	const { left, right, top, bottom } = frame;
	const known = (values: (number | null)[]) => values.filter((value): value is number => value !== null);
	const [across, up] = [valueOf(quadrant.x, known(data.points.x)), valueOf(quadrant.y, known(data.points.y))];
	const at = across === null ? (left + right) / 2 : Math.min(Math.max(frame.x.at(across), left), right);
	const level = up === null ? (top + bottom) / 2 : Math.min(Math.max(frame.y.at(up), top), bottom);
	const lines = [line("quadrant|x", "tablechart-quadrant", at, top, at, bottom, 1), line("quadrant|y", "tablechart-quadrant", left, level, right, level, 1)];

	const height = textHeight(layer, "tablechart-quadrant-name");
	const boxes: Box[] = [];

	const corners = quadrant.corners.map(({ corner, markup }): Text => {
		const width = textWidth(plainOf(markup), layer, "tablechart-quadrant-name");
		const [onRight, onBottom] = [corner.includes("right"), corner.includes("bottom")];
		const [boxLeft, boxTop] = [onRight ? right - INSET - width : left + INSET, onBottom ? bottom - INSET - height : top + INSET];
		boxes.push([boxLeft, boxTop, width, height]);
		return { kind: "text", key: `corner|${corner}`, class: "tablechart-quadrant-name", style: "", data: { corner }, row: 0, opacity: 1, frame: true, x: boxLeft + width / 2, y: boxTop + height / 2, text: markup, markup: true };
	});

	return { lines, corners, boxes };
};
