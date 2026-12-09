// The drawing area of a drawn type: its scale and its shapes, in the upright pixels of the shapes.
import type { Frame } from "../frame";
import type { DrawChart } from "./types";

/** On its side, up in the shapes is to the right of the chart, so a value is the negative of its place across. */
export const chartOf = (frame: Frame, across: boolean, largest: number): DrawChart => {
	const at = across ? (value: number) => -frame.at(value) : frame.at;

	return {
		y: at,
		zero: at(Math.min(Math.max(0, frame.low), frame.high)),
		size: (value, most) => (value === null || !largest ? 0 : most * Math.sqrt(Math.abs(value) / largest)),
		line: (x1, y1, x2, y2) => ({ kind: "line", x1, y1, x2, y2 }),
		circle: (x, y, r) => ({ kind: "circle", x, y, r }),
		rect: (x, y, width, height) => ({ kind: "rect", x, y, width, height }),
		number: (...places) => ({ kind: "number", places }),
		more: (column, ...places) => ({ kind: "number", places, column }),
	};
};

/** From a place in the shapes to its place in the chart. */
export const turnOf =
	(across: boolean) =>
	(x: number, y: number): [number, number] =>
		across ? [-y, x] : [x, y];
