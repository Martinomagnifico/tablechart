// The line as it is drawn, for placing numbers: straight from point to point, or along its curve, as close points in pieces
// without gaps, with the same curve as the drawing.
import { monotoneTangents } from "../../js/draw/smooth";
import type { LinePath } from "../place/obstacles";

// The distance between two points along a curve, in pixels.
const STEP = 4;

/** The rows of `line` in pieces without a gap. */
const piecesOf = (line: LinePath): number[][] => {
	const pieces: number[][] = [[]];

	line.xs.forEach((_x, row) => {
		if (!line.gaps[row]) pieces[pieces.length - 1].push(row);
		else if (pieces[pieces.length - 1].length) pieces.push([]);
	});

	return pieces.filter((piece) => piece.length > 0);
};

/** Points along a curve from one row to the next, with the controls a third of the way along, as the drawing has them. */
const alongCurve = (xs: number[], ys: number[], slopes: number[], index: number): [number, number][] => {
	const [x0, y0, x3, y3] = [xs[index], ys[index], xs[index + 1], ys[index + 1]];
	const third = (x3 - x0) / 3;
	const [y1, y2] = [y0 + slopes[index] * third, y3 - slopes[index + 1] * third];
	const steps = Math.max(2, Math.ceil((x3 - x0) / STEP));

	return Array.from({ length: steps }, (_none, step): [number, number] => {
		const t = step / steps;
		const u = 1 - t;
		return [x0 + (x3 - x0) * t, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3];
	});
};

/** The line as drawn: one path per piece without gaps, along the curve if it is smooth. */
export const drawnLine = (line: LinePath, smooth: boolean): LinePath[] =>
	piecesOf(line).map((rows) => {
		const [xs, ys] = [rows.map((row) => line.xs[row]), rows.map((row) => line.tops[row])];
		if (!smooth || rows.length < 3) return { xs, tops: ys, gaps: xs.map(() => false), series: line.series };

		const slopes = monotoneTangents(xs, ys);
		const points = [...xs.slice(1).flatMap((_x, index) => alongCurve(xs, ys, slopes, index)), [xs[xs.length - 1], ys[ys.length - 1]] as [number, number]];
		return { xs: points.map(([x]) => x), tops: points.map(([, y]) => y), gaps: points.map(() => false), series: line.series };
	});

/** The height of a line at `x`, between two of its points. */
export const heightIn = ({ xs, tops }: Pick<LinePath, "xs" | "tops">, x: number): number => {
	const index = Math.max(0, xs.findIndex((place) => place >= x) - 1);
	const [x1, x2, y1, y2] = [xs[index], xs[index + 1] ?? xs[index], tops[index], tops[index + 1] ?? tops[index]];
	return x2 === x1 ? y1 : y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
};

/** The points of the drawn line `reach` before and after `x`, on the piece of `x`, or as far as that piece goes. */
export const neighboursAt = (pieces: LinePath[], x: number, reach: number): { before?: [number, number]; after?: [number, number] } => {
	const piece = pieces.find(({ xs }) => x >= xs[0] - 0.5 && x <= xs[xs.length - 1] + 0.5);
	if (!piece) return {};
	const [first, last] = [piece.xs[0], piece.xs[piece.xs.length - 1]];
	const at = (place: number): [number, number] => [place, heightIn(piece, place)];
	return { before: first < x - 0.5 ? at(Math.max(x - reach, first)) : undefined, after: last > x + 0.5 ? at(Math.min(x + reach, last)) : undefined };
};
