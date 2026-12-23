// The path of a line or area in a circle: through its values round the middle, closed where it has no gap.
import type { Run } from "../scene";
import { firstPart } from "./paths";

type Spot = number[];

const short = (value: number): string => String(Math.round(value * 1000) / 1000);

const spot = ([x, y]: Spot): string => `${short(x)},${short(y)}`;

/** The place of each row: its angle clockwise from the top, and its height as the distance from the middle. */
const spotsOf = (run: Run, heights: number[]): Spot[] => {
	const { cx, cy } = run.polar ?? { cx: 0, cy: 0 };
	return run.xs.map((angle, row) => [cx + Math.sin(angle) * heights[row], cy - Math.cos(angle) * heights[row]]);
};

/** The two controls of the curve from `index` to the next spot, a sixth of the way to the spots around them. */
const controlsOf = (spots: Spot[], index: number, closed: boolean): [Spot, Spot] => {
	const count = spots.length;
	const at = (offset: number): Spot => spots[closed ? (index + offset + count) % count : Math.min(Math.max(index + offset, 0), count - 1)];
	const [before, from, to, after] = [at(-1), at(0), at(1), at(2)];
	return [
		[from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6],
		[to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6],
	];
};

/** From the first spot, straight or curved, through `shown` of the pieces between the spots; the last of them in part. */
const through = (spots: Spot[], closed: boolean, smooth: boolean, shown: number): string => {
	const pieces = closed ? spots.length : spots.length - 1;
	let path = `M${spot(spots[0])}`;

	for (let index = 0; index < pieces && index < shown; index++) {
		const [from, to] = [spots[index], spots[(index + 1) % spots.length]];
		const share = Math.min(shown - index, 1);

		if (!smooth) {
			path += `L${spot([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share])}`;
			continue;
		}

		const [first, second] = controlsOf(spots, index, closed);
		const curve = share < 1 ? firstPart([from, first, second, to], share) : [from, first, second, to];
		path += `C${spot(curve[1])} ${spot(curve[2])} ${spot(curve[3])}`;
	}

	return closed && shown >= pieces ? `${path}Z` : path;
};

/** The rows of each piece without a gap, and whether the run is one closed piece. */
const piecesOf = (run: Run): { pieces: number[][]; closed: boolean } => {
	if (run.bottoms || !run.gaps.some(Boolean)) return { pieces: [run.xs.map((_angle, row) => row)], closed: run.xs.length > 2 };
	const pieces: number[][] = [[]];

	run.xs.forEach((_angle, row) => {
		if (!run.gaps[row]) pieces[pieces.length - 1].push(row);
		else if (pieces[pieces.length - 1].length) pieces.push([]);
	});

	// A piece that reaches the end goes on into the first one, round the top.
	if (pieces.length > 1 && !run.gaps[0] && !run.gaps[run.xs.length - 1]) pieces[0] = [...(pieces.pop() ?? []), ...pieces[0]];
	return { pieces: pieces.filter((piece) => piece.length > 1), closed: false };
};

// An area whose foot is nearer to the middle than this has no hole in it.
const HOLE = 0.5;

/** A line round the middle, or an area from its foot to its top: its top round, and its foot the other way round, so it is a hole. */
export const polarPath = (run: Run): string => {
	const tops = spotsOf(run, run.tops);
	const { pieces, closed } = piecesOf(run);
	const rows = pieces.reduce((all, piece) => all + piece.length - (closed ? 0 : 1), 0);
	let left = (run.bottoms ? 1 : (run.reveal ?? 1)) * rows;

	const lines = pieces.map((piece) => {
		const path = left > 0 ? through(piece.map((row) => tops[row]), closed, run.smooth, left) : "";
		left -= piece.length - (closed ? 0 : 1);
		return path;
	});

	const bottoms = run.bottoms;
	if (!bottoms || !bottoms.some((bottom) => bottom > HOLE)) return lines.join("");
	const foot = spotsOf(run, bottoms).reverse();
	return `${lines.join("")}${through(foot, true, run.smooth, foot.length)}`;
};
