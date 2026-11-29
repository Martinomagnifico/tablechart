// The path of a line or an area, from its heights per row. Made again on every frame, so an area always meets the one under it.
import { curveTo, monotoneTangents } from "../../js/draw/smooth";
import type { Run } from "../scene";

type Point = [number, number];

const short = (value: number): string => String(Math.round(value * 100) / 100);

const slopesOf = (points: Point[], smooth: boolean): number[] | null =>
	smooth ? monotoneTangents(points.map(([x]) => x), points.map(([, y]) => y)) : null;

/** From the first point on, straight or curved. */
const through = (points: Point[], slopes: number[] | null): string =>
	points
		.slice(1)
		.map((point, index) => (slopes ? curveTo(points[index], point, slopes[index], slopes[index + 1]) : `L${short(point[0])},${short(point[1])}`))
		.join("");

/** The rows of each piece without a gap. */
const piecesOf = (run: Run): number[][] => {
	const pieces: number[][] = [[]];

	run.xs.forEach((_x, row) => {
		if (!run.gaps[row]) pieces[pieces.length - 1].push(row);
		else if (pieces[pieces.length - 1].length) pieces.push([]);
	});

	return pieces.filter((piece) => piece.length > 1);
};

export const runPath = (run: Run): string =>
	piecesOf(run)
		.map((rows) => {
			const top: Point[] = rows.map((row) => [run.xs[row], run.tops[row]]);
			const line = `M${short(top[0][0])},${short(top[0][1])}${through(top, slopesOf(top, run.smooth))}`;
			if (!run.bottoms) return line;

			// Back along the bottom, from right to left.
			const bottom: Point[] = rows.map((row): Point => [run.xs[row], run.bottoms?.[row] ?? 0]).reverse();
			return `${line}L${short(bottom[0][0])},${short(bottom[0][1])}${through(bottom, slopesOf(bottom, run.smooth))}Z`;
		})
		.join("");

// ---------------------------------------------------------------------------------------------------------------------------------

const TURN = 2 * Math.PI;

/** On a circle, `angle` clockwise from the top. */
const onCircle = (cx: number, cy: number, radius: number, angle: number): string =>
	`${short(cx + Math.sin(angle) * radius)},${short(cy - Math.cos(angle) * radius)}`;

/** A slice: along the outside, back along the inside; a whole ring in two halves, as one arc cannot close a circle. */
export const arcPath = ({ cx, cy, inner, outer, start, length }: { cx: number; cy: number; inner: number; outer: number; start: number; length: number }): string => {
	if (length <= 0) return "";
	if (length >= TURN - 1e-6) return arcPath({ cx, cy, inner, outer, start, length: TURN / 2 }) + arcPath({ cx, cy, inner, outer, start: start + TURN / 2, length: TURN / 2 });

	const end = start + length;
	const large = length > Math.PI ? 1 : 0;
	const outside = `M${onCircle(cx, cy, outer, start)}A${short(outer)},${short(outer)} 0 ${large} 1 ${onCircle(cx, cy, outer, end)}`;
	if (inner <= 0) return `${outside}L${short(cx)},${short(cy)}Z`;
	return `${outside}L${onCircle(cx, cy, inner, end)}A${short(inner)},${short(inner)} 0 ${large} 0 ${onCircle(cx, cy, inner, start)}Z`;
};
