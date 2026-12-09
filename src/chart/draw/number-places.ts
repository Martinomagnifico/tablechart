// Where the number of a row can go: just past its shapes on a side, at a point, or inside its first circle.
import type { NumberPlace, DrawShape } from "./types";

type Point = [number, number];

// Between the shapes of a row and its number, in pixels.
const GAP = 5;

// The share of the height of a line of text that its digits take.
const DIGITS = 0.7;

export interface NumberAsk {
	below: boolean;

	/** Its width and height upright, where on its side the width goes up; and its width and height on the screen. */
	size: Point;
	screen: Point;

	/** Where it goes without shapes: the middle of the row, at zero. */
	alone: Point;
}

const boundsOf = (drawn: DrawShape[], alone: Point) => {
	const xs: number[] = [];
	const ys: number[] = [];

	for (const shape of drawn) {
		if (shape.kind === "line") {
			xs.push(shape.x1, shape.x2);
			ys.push(shape.y1, shape.y2);
		}

		if (shape.kind === "circle") {
			xs.push(shape.x - shape.r, shape.x + shape.r);
			ys.push(shape.y - shape.r, shape.y + shape.r);
		}

		if (shape.kind === "rect") {
			xs.push(shape.x, shape.x + shape.width);
			ys.push(shape.y, shape.y + shape.height);
		}
	}

	if (!xs.length) return { left: alone[0], right: alone[0], top: alone[1], bottom: alone[1] };
	return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};

/** The places upright, and the middle of the first circle if `inside` is asked for and the number fits there. */
export const numberPlaces = (drawn: DrawShape[], places: NumberPlace[], ask: NumberAsk): { points: Point[]; inside: Point | null } => {
	const asked: NumberPlace[] = places.length ? places : [ask.below ? "below" : "above"];
	const at = asked.indexOf("inside");
	const bounds = boundsOf(drawn, ask.alone);
	const [middleX, middleY] = [(bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2];
	const [width, height] = ask.size;

	const pointOf = (place: NumberPlace): Point => {
		if (Array.isArray(place)) return place;
		if (place === "above") return [middleX, bounds.top - GAP - height / 2];
		if (place === "below") return [middleX, bounds.bottom + GAP + height / 2];
		if (place === "left") return [bounds.left - GAP - width / 2, middleY];
		return [bounds.right + GAP + width / 2, middleY];
	};

	const circle = drawn.find((shape) => shape.kind === "circle");
	const fits = circle && Math.hypot(ask.screen[0] / 2, (ask.screen[1] * DIGITS) / 2) <= circle.r;
	// Where it fits inside, the places after that are never tried; where it does not, they are.
	if (at >= 0 && fits) return { points: asked.slice(0, at).map(pointOf), inside: [circle.x, circle.y] };
	return { points: asked.filter((place) => place !== "inside").map(pointOf), inside: null };
};
