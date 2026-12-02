// The path of a line or an area, from its heights per row. Made again on every frame, so an area always meets the one under it.
import { monotoneTangents } from "../../js/draw/smooth";
import type { Run } from "../scene";

const short = (value: number): string => String(Math.round(value * 100) / 100);

const at = (start: number, end: number, share: number): number => start + (end - start) * share;

/** The first part of a curve, up to `share` of it, by de Casteljau: its own start, two controls and end. */
const firstPart = (curve: number[][], share: number): number[][] => {
	const [p0, p1, p2, p3] = curve;
	const mix = (first: number[], second: number[]) => [at(first[0], second[0], share), at(first[1], second[1], share)];
	const [a, b, c] = [mix(p0, p1), mix(p1, p2), mix(p2, p3)];
	const [d, e] = [mix(a, b), mix(b, c)];
	return [p0, a, d, mix(d, e)];
};

const point = ([x, y]: number[]): string => `${short(x)},${short(y)}`;

/**
 * From the first point on, straight or curved, up to `limit` across; with loops, as this is made again for thousands of rows on
 * every frame. The controls of a curve are a third of the way along, so its x runs evenly and a cut at `limit` is exact.
 */
const through = (xs: number[], ys: number[], smooth: boolean, limit = Number.POSITIVE_INFINITY): string => {
	const slopes = smooth ? monotoneTangents(xs, ys) : null;
	let path = "";

	for (let index = 1; index < xs.length; index++) {
		const [x, y] = [xs[index], ys[index]];
		const [lastX, lastY] = [xs[index - 1], ys[index - 1]];
		if (lastX >= limit) break;
		const share = x > limit ? (limit - lastX) / (x - lastX) : 1;

		if (!slopes) {
			path += `L${short(at(lastX, x, share))},${short(at(lastY, y, share))}`;
			continue;
		}

		// The two controls are a third of the way along, on the slopes at both ends, as curveTo has them.
		const third = (x - lastX) / 3;
		const curve = [[lastX, lastY], [lastX + third, lastY + slopes[index - 1] * third], [x - third, y - slopes[index] * third], [x, y]];
		const [, first, second, end] = share < 1 ? firstPart(curve, share) : curve;
		path += `C${point(first)} ${point(second)} ${point(end)}`;
	}

	return path;
};

/** The rows of each piece without a gap. */
const piecesOf = (run: Run): number[][] => {
	const pieces: number[][] = [[]];

	run.xs.forEach((_x, row) => {
		if (!run.gaps[row]) pieces[pieces.length - 1].push(row);
		else if (pieces[pieces.length - 1].length) pieces.push([]);
	});

	return pieces.filter((piece) => piece.length > 1);
};

// At most this many points per pixel across: more cannot be seen, and each one makes every frame slower.
const PER_PIXEL = 2;

/** The rows of a piece, one per half pixel across, with its first and last; by place alone, so stacked areas keep the same rows. */
const thinRows = (rows: number[], xs: number[]): number[] => {
	if (rows.length <= 2) return rows;

	const kept = [rows[0]];
	let last = Math.round(xs[rows[0]] * PER_PIXEL);

	for (let index = 1; index < rows.length - 1; index++) {
		const place = Math.round(xs[rows[index]] * PER_PIXEL);
		if (place === last) continue;
		kept.push(rows[index]);
		last = place;
	}

	kept.push(rows[rows.length - 1]);
	return kept;
};

/** The place across up to which a line is shown, from its first row to its last; an area is shown whole. */
const limitOf = (run: Run): number => {
	if (run.reveal === undefined || run.reveal >= 1 || run.bottoms) return Number.POSITIVE_INFINITY;
	return at(run.xs[0] ?? 0, run.xs[run.xs.length - 1] ?? 0, run.reveal);
};

const pieceOf = (run: Run, allRows: number[]): string => {
	const rows = run.flat ? allRows : thinRows(allRows, run.xs);
	const xs = rows.map((row) => run.xs[row]);
	const tops = rows.map((row) => run.tops[row]);
	const limit = limitOf(run);
	if (xs[0] > limit) return "";
	const line = `M${short(xs[0])},${short(tops[0])}${through(xs, tops, run.smooth, limit)}`;
	if (!run.bottoms) return line;

	// Back along the bottom, from right to left.
	const backXs = xs.slice().reverse();
	const bottoms = rows.map((row) => run.bottoms?.[row] ?? 0).reverse();
	return `${line}L${short(backXs[0])},${short(bottoms[0])}${through(backXs, bottoms, run.smooth)}Z`;
};

export const runPath = (run: Run): string =>
	piecesOf(run)
		.map((rows) => pieceOf(run, rows))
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
