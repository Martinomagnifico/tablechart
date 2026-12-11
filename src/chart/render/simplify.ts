// Ramer-Douglas-Peucker simplification for dense straight lines and areas, keeping every point within a quarter pixel.

// Only pieces with more than this many points are simplified; smaller charts stay exact.
const SIMPLIFY_FROM = 64;

// Squared perpendicular distance limit, in pixels: 0.25 px is unseen on screen and zoomed PDFs alike.
const TOLERANCE_SQ = 0.25 * 0.25;

/** Squared perpendicular distance from (pointX, pointY) to the line through (startX, startY) and (endX, endY). */
const distanceSq = (pointX: number, pointY: number, startX: number, startY: number, endX: number, endY: number): number => {
	const spanX = endX - startX;
	const spanY = endY - startY;
	const lengthSq = spanX * spanX + spanY * spanY;
	if (!lengthSq) return (pointX - startX) ** 2 + (pointY - startY) ** 2;
	const cross = spanY * (pointX - startX) - spanX * (pointY - startY);
	return (cross * cross) / lengthSq;
};

/** The rows of a straight piece whose removal would move the path by more than a quarter pixel. */
export const simplifyRows = (rows: number[], xs: number[], ys: number[]): number[] => {
	const count = rows.length;
	if (count <= SIMPLIFY_FROM) return rows;

	const keep = new Uint8Array(count);
	keep[0] = 1;
	keep[count - 1] = 1;
	const stack: [number, number][] = [[0, count - 1]];

	while (stack.length) {
		const [start, end] = stack.pop() as [number, number];
		const [startRow, endRow] = [rows[start], rows[end]];
		const [startX, startY, endX, endY] = [xs[startRow], ys[startRow], xs[endRow], ys[endRow]];
		let most = 0;
		let furthest = -1;

		for (let index = start + 1; index < end; index++) {
			const row = rows[index];
			const squared = distanceSq(xs[row], ys[row], startX, startY, endX, endY);
			if (squared <= most) continue;
			most = squared;
			furthest = index;
		}

		if (most > TOLERANCE_SQ && furthest >= 0) {
			keep[furthest] = 1;
			stack.push([start, furthest], [furthest, end]);
		}
	}

	return rows.filter((_row, index) => keep[index]);
};
