// What a number must not cover: the points and bars that can be seen, and the lines over columns as small pieces along them.
import type { Box } from "../../js/layout/collision";
import { overlaps } from "../../js/layout/collision";
import { isInside, type Point, type Scene, type Text } from "../scene";
import { boxAt } from "./fit";

/** Where a line goes: a height per row, the rows without a value, and its series. */
export interface LinePath {
	xs: number[];
	tops: number[];
	gaps: boolean[];
	series?: number;
}

// Room kept above and below a line, for its width and its points; from its own line, a number keeps half the width of a line.
// The distance between two pieces of a line, in pixels.
const ROOM = 5;
const OWN_ROOM = 1;
const STEP = 2;

// A point with half its 2px stroke, as it shows; less high by `leading` at the top and bottom, the room a number has round its digits.
const pointBox = ({ x, y, size }: Point, leading: number): Box => {
	const high = Math.max(size * 2 + 2 - 2 * leading, 0);
	return [x - size - 1, y - high / 2, size * 2 + 2, high];
};

// The pieces of each line, by the room they keep: a scene asks for them for every place of every number.
const made = new WeakMap<LinePath, Map<number, Box[]>>();

/** A line as thin upright pieces close together, as high as the room it keeps. */
const piecesOf = (line: LinePath, room: number): Box[] => {
	const known = made.get(line) ?? new Map<number, Box[]>();
	made.set(line, known);
	if (known.has(room)) return known.get(room) as Box[];

	const pieces = line.xs.slice(1).flatMap((x2, index): Box[] => {
		const [x1, y1, y2] = [line.xs[index], line.tops[index], line.tops[index + 1]];
		if (line.gaps[index] || line.gaps[index + 1]) return [];
		const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / STEP));
		return Array.from({ length: steps + 1 }, (_none, step): Box => [x1 + ((x2 - x1) * step) / steps, y1 + ((y2 - y1) * step) / steps - room, 0, 2 * room]);
	});

	known.set(room, pieces);
	return pieces;
};

/** Whether a box crosses one of `lines`; the line of series `own` only where the box touches it. */
export const crossesLines = (box: Box, lines: LinePath[], own?: number): boolean =>
	lines.some((line) => piecesOf(line, line.series !== undefined && line.series === own ? OWN_ROOM : ROOM).some((piece) => overlaps(piece, box)));

/** How many separate stretches of `lines` a box is over, as two where a line goes down and up again through it. */
export const stretchesOf = (box: Box, lines: LinePath[]): number =>
	lines.reduce((count, line) => {
		const over = piecesOf(line, OWN_ROOM).map((piece) => overlaps(piece, box));
		return count + over.filter((one, index) => one && !over[index - 1]).length;
	}, 0);

/** Points, bars and names at the ends of lines; over columns, the numbers inside them that do not move instead of the bars. */
export const obstaclesOf = (scene: Scene, overColumns: boolean, widthOf: (text: Text) => number, line: number, leading = 0): Box[] =>
	scene.marks.flatMap((mark): Box[] => {
		if (!mark.opacity) return [];
		if (mark.kind === "point") return [pointBox(mark, leading)];
		if (mark.kind === "text" && overColumns && isInside(mark) && !mark.places) return [boxAt(mark.x, mark.y, widthOf(mark), line)];
		if (mark.kind === "text" && mark.class.startsWith("tablechart-end-name")) return [boxAt(mark.x, mark.y, widthOf(mark), line)];
		return mark.kind === "box" && !overColumns && mark.width > 0 && mark.height > 0 ? [[mark.x, mark.y, mark.width, mark.height]] : [];
	});
