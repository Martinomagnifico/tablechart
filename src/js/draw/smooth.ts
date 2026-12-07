// Monotone cubic interpolation, as d3's `curveMonotoneX`: the curve never overshoots its points.

type Point = [number, number];

/** Two decimals are enough for a path, and keep it short. */
export const fixed = (value: number): number => Number(value.toFixed(2));

/** The slope of the curve at each point of one run without gaps. `xs` grows from left to right. */
export function monotoneTangents(xs: number[], ys: number[]): number[] {
	const count = xs.length;
	if (count < 2) return xs.map(() => 0);

	// The slope of the straight line from one point to the next.
	const slopeFrom = (index: number): number => (ys[index + 1] - ys[index]) / (xs[index + 1] - xs[index] || 1);

	const tangents = new Array<number>(count).fill(0);

	for (let index = 1; index < count - 1; index++) {
		const slopeBefore = slopeFrom(index - 1);
		const slopeAfter = slopeFrom(index);

		// At a peak, a dip or the edge of a flat stretch, the curve is flat, so it does not overshoot.
		if (slopeBefore * slopeAfter <= 0) continue;

		const widthBefore = xs[index] - xs[index - 1];
		const widthAfter = xs[index + 1] - xs[index];
		const weighted = (slopeBefore * widthAfter + slopeAfter * widthBefore) / (widthBefore + widthAfter || 1);
		const steepest = Math.min(2 * Math.abs(slopeBefore), 2 * Math.abs(slopeAfter), Math.abs(weighted));
		tangents[index] = Math.sign(slopeBefore) * steepest || 0;
	}

	if (count === 2) {
		tangents[0] = slopeFrom(0);
		tangents[1] = slopeFrom(0);
		return tangents;
	}

	// An end point has one neighbour, so its slope follows from the line to it and that neighbour's slope.
	const endSlope = (from: number, to: number, neighbour: number): number => {
		const width = xs[to] - xs[from];
		if (!width) return neighbour;
		const slope = (ys[to] - ys[from]) / width;
		return (3 * slope - neighbour) / 2;
	};

	tangents[0] = endSlope(0, 1, tangents[1]);
	tangents[count - 1] = endSlope(count - 2, count - 1, tangents[count - 2]);
	return tangents;
}

/** The two control points of the cubic Bézier from `start` to `end`, with the slope at each end. */
export function controls(start: Point, end: Point, startSlope: number, endSlope: number): [Point, Point] {
	const third = (end[0] - start[0]) / 3;

	return [
		[start[0] + third, start[1] + startSlope * third],
		[end[0] - third, end[1] - endSlope * third],
	];
}

/** The `C` command of a path from `start` to `end`, for after a path that is at `start`. */
export function curveTo(start: Point, end: Point, startSlope: number, endSlope: number): string {
	const [first, second] = controls(start, end, startSlope, endSlope);

	const point = ([x, y]: Point) => `${fixed(x)},${fixed(y)}`;

	return `C${point(first)} ${point(second)} ${point(end)}`;
}
