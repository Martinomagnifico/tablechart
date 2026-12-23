// The path of a line or an area, from its heights per row. Made again on every frame, so an area always meets the one under it.
import { monotoneTangents } from "../draw/smooth";
import type { Box, Elbow, Run, Segment } from "../scene";
import { simplifyRows } from "./simplify";
import { polarPath } from "./polar-path";

const short = (value: number): string => String(Math.round(value * 1000) / 1000);

const at = (start: number, end: number, share: number): number => start + (end - start) * share;

/** The first part of a curve, up to `share` of it, by de Casteljau: its own start, two controls and end. */
export const firstPart = (curve: number[][], share: number): number[][] => {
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
	const simplify = !run.flat && !run.smooth;
	const topRows = simplify ? simplifyRows(rows, run.xs, run.tops) : rows;
	const xs = topRows.map((row) => run.xs[row]);
	const tops = topRows.map((row) => run.tops[row]);
	const limit = limitOf(run);
	if (xs[0] > limit) return "";
	const line = `M${short(xs[0])},${short(tops[0])}${through(xs, tops, run.smooth, limit)}`;
	if (!run.bottoms) return line;

	// Back along the bottom, from right to left; simplified left to right so stacked areas share the same rows.
	const bottomRows = (simplify ? simplifyRows(rows, run.xs, run.bottoms) : rows).slice().reverse();
	const backXs = bottomRows.map((row) => run.xs[row]);
	const bottoms = bottomRows.map((row) => run.bottoms?.[row] ?? 0);
	return `${line}L${short(backXs[0])},${short(bottoms[0])}${through(backXs, bottoms, run.smooth)}Z`;
};

// Of the time a step line takes for a row, this share is for going up or down to it; the rest for going across it.
const RISE = 0.35;

// So a whole number of rows does not show a bit of the next one.
const EPSILON = 1e-6;

/** How far a step line that shows `rows` rows is at row `row`, and how far up or down, and across it; both 0 if it is not there yet. */
const progressAt = (rows: number, row: number, steps: boolean): { up: number; across: number } => {
	const share = Math.min(rows - row, 1);
	if (share <= EPSILON) return { up: 0, across: 0 };
	if (!steps) return { up: 1, across: share };
	return { up: Math.min(share / RISE, 1), across: Math.max((share - RISE) / (1 - RISE), 0) };
};

const rowsShown = (run: Run): number => (run.xs.length / 2) * Math.min(run.reveal ?? 1, 1);

/** A step line, up to where it is shown: up or down to each row first, then across it. */
const flatPiece = (run: Run, points: number[]): string => {
	const shown = rowsShown(run);
	let path = "";

	for (let index = 0; index + 1 < points.length; index += 2) {
		const [start, end] = [points[index], points[index + 1]];
		const [top, before] = [run.tops[start], index ? run.tops[points[index - 1]] : run.tops[start]];
		const { up, across } = progressAt(shown, start / 2, top !== before);
		if (!up) break;
		path += `${index ? "L" : "M"}${short(run.xs[start])},${short(at(before, top, up))}`;
		if (!across) break;
		path += `L${short(at(run.xs[start], run.xs[end], across))},${short(top)}`;
	}

	return path;
};

/** The share of its width that a step area shows, as its line goes: it waits while the line goes up or down. */
export const widthShown = (run: Run): number | undefined => {
	if (!run.flat || run.reveal === undefined || run.reveal >= 1) return run.reveal;
	const shown = rowsShown(run);
	const row = Math.floor(shown + EPSILON);
	const steps = row > 0 && row < run.tops.length / 2 && run.tops[row * 2] !== run.tops[row * 2 - 1];
	return (row + progressAt(shown, row, steps).across) / (run.xs.length / 2);
};

export const runPath = (run: Run): string => {
	if (run.polar) return polarPath(run);
	return piecesOf(run)
		.map((rows) => (run.flat && !run.bottoms ? flatPiece(run, rows) : pieceOf(run, rows)))
		.join("");
};

// ---------------------------------------------------------------------------------------------------------------------------------

const TURN = 2 * Math.PI;

/** On a circle, `angle` clockwise from the top. */
const onCircle = (cx: number, cy: number, radius: number, angle: number): string =>
	`${short(cx + Math.sin(angle) * radius)},${short(cy - Math.cos(angle) * radius)}`;

/** A slice: along the outside, back along the inside; split in two over half a turn so nearly full rings never collapse. */
export const arcPath = ({ cx, cy, inner, outer, start, span }: { cx: number; cy: number; inner: number; outer: number; start: number; span: number }): string => {
	if (span <= 0) return "";
	const full = span >= TURN - 1e-6;
	const half = start + (full ? Math.PI : span / 2);
	const end = full ? start : start + span;
	const outerArc =
		span > Math.PI
			? `M${onCircle(cx, cy, outer, start)}A${short(outer)},${short(outer)} 0 0 1 ${onCircle(cx, cy, outer, half)}A${short(outer)},${short(outer)} 0 0 1 ${onCircle(cx, cy, outer, end)}`
			: `M${onCircle(cx, cy, outer, start)}A${short(outer)},${short(outer)} 0 0 1 ${onCircle(cx, cy, outer, end)}`;

	if (full) {
		if (inner <= 0) return `${outerArc}Z`;
		return `${outerArc}ZM${onCircle(cx, cy, inner, start)}A${short(inner)},${short(inner)} 0 0 0 ${onCircle(cx, cy, inner, half)}A${short(inner)},${short(inner)} 0 0 0 ${onCircle(cx, cy, inner, start)}Z`;
	}

	if (inner <= 0) return `${outerArc}L${short(cx)},${short(cy)}Z`;
	const innerArc =
		span > Math.PI
			? `A${short(inner)},${short(inner)} 0 0 0 ${onCircle(cx, cy, inner, half)}A${short(inner)},${short(inner)} 0 0 0 ${onCircle(cx, cy, inner, start)}`
			: `A${short(inner)},${short(inner)} 0 0 0 ${onCircle(cx, cy, inner, start)}`;
	return `${outerArc}L${onCircle(cx, cy, inner, end)}${innerArc}Z`;
};

// How round the corners of a line that goes on to its label are, in pixels, if its parts are long enough.
const CORNER = 4;

const sign = (value: number): number => (value < 0 ? -1 : 1);

/** A line that goes on to its label as one path: two rounded corners, flat where it does not bend. */
export const elbowPath = ({ x1, y1, y2 }: Segment, { x, y, bend, upright }: Elbow): string => {
	if (upright) {
		const side = sign(x1 - x);
		const round = Math.max(0, Math.min(CORNER, Math.abs(x1 - x) / 2, bend - y, y2 - bend));
		// From the foot of the line up to its label, so the dashes of the line stay where they are while its connector changes.
		return `M${short(x1)},${short(y2)}V${short(bend + round)}Q${short(x1)},${short(bend)} ${short(x1 - side * round)},${short(bend)}H${short(x + side * round)}Q${short(x)},${short(bend)} ${short(x)},${short(bend - round)}V${short(y)}`;
	}

	const way = sign(y - y1);
	const round = Math.max(0, Math.min(CORNER, Math.abs(y - y1) / 2, bend - x1, x - bend));
	return `M${short(x1)},${short(y1)}H${short(bend - round)}Q${short(bend)},${short(y1)} ${short(bend)},${short(y1 + way * round)}V${short(y - way * round)}Q${short(bend)},${short(y)} ${short(bend + round)},${short(y)}H${short(x)}`;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** A closed box with the same round corners on every side. */
const roundRect = (x: number, y: number, width: number, height: number, radius: number): string => {
	const r = Math.max(0, Math.min(radius, width / 2, height / 2));
	const arc = (toX: number, toY: number) => `A${short(r)},${short(r)} 0 0 1 ${short(toX)},${short(toY)}`;
	return `M${short(x + r)},${short(y)}L${short(x + width - r)},${short(y)}${arc(x + width, y + r)}L${short(x + width)},${short(y + height - r)}${arc(x + width - r, y + height)}L${short(x + r)},${short(y + height)}${arc(x, y + height - r)}L${short(x)},${short(y + r)}${arc(x + r, y)}Z`;
};

/** How far the round corners of a box reach along its sides, as `roundedPath` gives them. */
export const roundingOf = ({ width, height, radius = 0, base = "bottom", floats }: Box): number => {
	const [wide, long] = base === "left" || base === "right" ? [Math.max(height, 0), Math.max(width, 0)] : [Math.max(width, 0), Math.max(height, 0)];
	return Math.max(0, floats ? Math.min(radius, wide / 2, long / 2) : Math.min(radius, wide / 2, (long + radius) / 2));
};

/**
 * A bar rounded at its end, as the end of a box with round corners that goes on past its base: open at its base, so its stroke
 * leaves the base out. A short bar has the part of those corners that it reaches.
 */
export const roundedPath = ({ x, y, width, height, radius = 0, base = "bottom", floats }: Box): string => {
	if (floats) return roundRect(x, y, Math.max(width, 0), Math.max(height, 0), radius);
	const across = base === "left" || base === "right";
	const [wide, long] = across ? [Math.max(height, 0), Math.max(width, 0)] : [Math.max(width, 0), Math.max(height, 0)];
	const round = Math.max(0, Math.min(radius, wide / 2, (long + radius) / 2));

	// In its own terms: `along` from the base to the end, `side` across it; then on the screen, by the side of its base.
	const at = (side: number, along: number): string => {
		if (base === "bottom") return `${short(x + side)},${short(y + height - along)}`;
		if (base === "top") return `${short(x + side)},${short(y + along)}`;
		if (base === "left") return `${short(x + along)},${short(y + side)}`;
		return `${short(x + width - along)},${short(y + side)}`;
	};

	const sweep = base === "bottom" || base === "left" ? 1 : 0;
	const centre = long - round;
	const start = centre >= 0 ? 0 : round - Math.sqrt(Math.max(round * round - centre * centre, 0));
	const arc = (side: number, along: number) => `A${short(round)},${short(round)} 0 0 ${sweep} ${at(side, along)}`;
	const [up, down] = centre >= 0 ? [`L${at(0, centre)}`, `L${at(wide, 0)}`] : ["", ""];
	return `M${at(start, 0)}${up}${arc(round, long)}L${at(wide - round, long)}${arc(wide - start, Math.max(centre, 0))}${down}`;
};
