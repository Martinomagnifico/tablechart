// The paths of brackets, arrowheads and cuts: each kind always with the same commands, so it moves from one place to the next.
import type { Cut, Segment } from "../scene";

const short = (value: number): string => String(Math.round(value * 10) / 10);

const sign = (value: number): number => (value < 0 ? -1 : 1);

// How round the corners of a bracket are, in pixels, if its parts are long enough.
const CORNER = 5;

/** A bracket over `at`: from (x1, y1) to the bar over `at`, along it, and on to (x2, y2), with two round corners. */
export const bracketPath = ({ x1, y1, x2, y2 }: Segment, { at, across }: { at: number; across: boolean }): string => {
	if (across) {
		const [out, back, side] = [sign(at - x1), sign(x2 - at), sign(y2 - y1)];
		const round = Math.max(0, Math.min(CORNER, Math.abs(at - x1), Math.abs(x2 - at), Math.abs(y2 - y1) / 2));
		return `M${short(x1)},${short(y1)}H${short(at - out * round)}Q${short(at)},${short(y1)} ${short(at)},${short(y1 + side * round)}V${short(y2 - side * round)}Q${short(at)},${short(y2)} ${short(at + back * round)},${short(y2)}H${short(x2)}`;
	}

	const [out, back, side] = [sign(at - y1), sign(y2 - at), sign(x2 - x1)];
	const round = Math.max(0, Math.min(CORNER, Math.abs(at - y1), Math.abs(y2 - at), Math.abs(x2 - x1) / 2));
	return `M${short(x1)},${short(y1)}V${short(at - out * round)}Q${short(x1)},${short(at)} ${short(x1 + side * round)},${short(at)}H${short(x2 - side * round)}Q${short(x2)},${short(at)} ${short(x2)},${short(at + back * round)}V${short(y2)}`;
};

/** A filled arrowhead: its tip at (x2, y2), its base at (x1, y1), `half` wide on each side. */
export const arrowPath = ({ x1, y1, x2, y2 }: Segment, half: number): string => {
	const length = Math.hypot(x2 - x1, y2 - y1) || 1;
	const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length];
	return `M${short(x2)},${short(y2)}L${short(x1 + nx * half)},${short(y1 + ny * half)}L${short(x1 - nx * half)},${short(y1 - ny * half)}Z`;
};

type Corner = [number, number];

/** One edge of a cut: straight, or a zigzag, which goes back and forth along the bar three times. */
const edgeOf = ([x1, y1]: Corner, [x2, y2]: Corner, [along, alongY]: Corner, zigzag: boolean, shift: number): Corner[] => {
	const moved = (x: number, y: number, by: number): Corner => [x + along * by, y + alongY * by];
	if (!zigzag) return [moved(x1, y1, shift), moved(x2, y2, shift)];

	const rise = Math.hypot(x2 - x1, y2 - y1) * 0.08;
	return [0, 1, 2, 3].map((step) => moved(x1 + ((x2 - x1) * step) / 3, y1 + ((y2 - y1) * step) / 3, shift + (step % 2 ? -rise : rise)));
};

const lineThrough = (corners: Corner[]): string => corners.map(([x, y], index) => `${index ? "L" : "M"}${short(x)},${short(y)}`).join("");

/**
 * A cut from (x1, y1) to (x2, y2) through a bar or an axis line, which goes the other way: its two edges, `gap` apart along the bar,
 * or with `band`, the gap between them, closed, to cover the bar there.
 */
export const cutPath = ({ x1, y1, x2, y2 }: Segment, { gap, zigzag, band, inline }: Cut): string => {
	if (inline) return inlinePath([x1, y1], [x2, y2], gap / 2, band);
	// The edges are apart along the bar, not across the slant, so both start and end at the same place across it, as published.
	const along: Corner = Math.abs(x2 - x1) >= Math.abs(y2 - y1) ? [0, sign(x2 - x1)] : [-sign(y2 - y1), 0];
	const first = edgeOf([x1, y1], [x2, y2], along, zigzag, -gap / 2);
	const second = edgeOf([x1, y1], [x2, y2], along, zigzag, gap / 2);
	if (band) return `${lineThrough([...first, ...second.reverse()])}Z`;
	return lineThrough(first) + lineThrough(second);
};

/** A zigzag in a line, from one point on it to another: once to each side, `half` far; or with `band`, a box over the straight line there. */
const inlinePath = ([x1, y1]: Corner, [x2, y2]: Corner, half: number, band: boolean): string => {
	const length = Math.hypot(x2 - x1, y2 - y1) || 1;
	const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length];
	const at = (share: number, side: number): Corner => [x1 + (x2 - x1) * share + nx * side, y1 + (y2 - y1) * share + ny * side];
	if (band) return `${lineThrough([at(0, -half), at(1, -half), at(1, half), at(0, half)])}Z`;
	return lineThrough([at(0, 0), at(0.25, half), at(0.75, -half), at(1, 0)]);
};
