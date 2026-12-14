// The numbers of a donut or pie: inside a slice of a pie if it fits there, else next to the slice with a short line, as published.
// Where numbers would touch, those of the largest slices stay.
import type { Ask, Data } from "../data";
import { written } from "../format";
import { textHeight, textWidth } from "../measure";
import type { Arc, Segment, Text } from "../scene";
import { inkInline, inkOf } from "./common";

// Digits take about this share of the height of their line.
export const DIGITS = 0.56;

// The short line from the ring, and the room between its end and the number, in pixels.
const LEADER_FROM = 2;
const LEADER_TO = 7;
export const NUMBER_FROM = 9;

// How far in a number inside a slice of a pie is, as a share of the radius, and the room it keeps to the sides and the edge.
export const INSIDE_AT = 0.62;
const INSIDE_ROOM = 6;

const TURN = 2 * Math.PI;

type Box = [number, number, number, number];

/** How near a box centred at `reach` along an angle comes to the middle: the distance to its nearest point. */
const nearest = (reach: number, sin: number, cos: number, halfWidth: number, halfHeight: number): number =>
	Math.hypot(Math.max(Math.abs(sin * reach) - halfWidth, 0), Math.max(Math.abs(cos * reach) - halfHeight, 0));

/** How far out a box goes along an angle, so its nearest point is `distance` from the middle. */
export const reachFor = (distance: number, sin: number, cos: number, halfWidth: number, halfHeight: number): number => {
	let [low, high] = [distance, distance + halfWidth + halfHeight];

	for (let step = 0; step < 24; step++) {
		const middle = (low + high) / 2;
		if (nearest(middle, sin, cos, halfWidth, halfHeight) < distance) low = middle;
		else high = middle;
	}

	return high;
};

/** Whether a box centred at (x, y) lies inside its slice, `room` from its sides, which are half a gap from the line between slices. */
export const fitsIn = (slice: Arc, x: number, y: number, width: number, height: number): boolean => {
	const room = INSIDE_ROOM + (slice.gap ?? 0) / 2;

	return [-1, 1].every((across) =>
		[-1, 1].every((down) => {
			const [dx, dy] = [x + (across * width) / 2 - slice.cx, y + (down * height) / 2 - slice.cy];
			const distance = Math.hypot(dx, dy);
			const turned = (((Math.atan2(dx, -dy) - slice.start) % TURN) + TURN) % TURN;
			const fromSide = Math.min(turned, slice.span - turned);
			return distance <= slice.outer - INSIDE_ROOM && turned <= slice.span && (fromSide >= Math.PI / 2 || distance * Math.sin(fromSide) >= room);
		})
	);
};

const touches = ([x, y, width, height]: Box, [otherX, otherY, otherWidth, otherHeight]: Box): boolean =>
	x < otherX + otherWidth && otherX < x + width && y < otherY + otherHeight && otherY < y + height;

// ---------------------------------------------------------------------------------------------------------------------------------

export interface RingNumbersAsk {
	data: Data;
	ask: Ask;
	layer: Element;

	/** The slices as they are when the chart is whole, which the numbers go with, and the size of the scene. */
	slices: Arc[];
	width: number;
	height: number;
	pie: boolean;

	/** How large the numbers are, below 1 on a small donut. */
	fit?: number;
}

/** A number per slice, and the line to each number outside. */
export const ringNumbers = ({ data, ask, layer, slices, width, height, pie, fit = 1 }: RingNumbersAsk): (Text | Segment)[] => {
	const plainLine = textHeight(layer, "tablechart-value") * fit;
	const kept: Box[] = [];
	const marks = new Map<number, (Text | Segment)[]>();

	// The largest slices first, so they keep their numbers where numbers would touch.
	const order = slices.map((_slice, series) => series).sort((first, second) => slices[second].span - slices[first].span || first - second);

	for (const series of order) {
		const slice = slices[series];
		const value = data.values[series][0];
		const text = written(value ?? 0, data.formats[series]);
		const className = ["tablechart-value", ...(data.slices?.classes[series] ?? [])].join(" ");
		const textWide = textWidth(text, layer, className) * fit;
		const line = className === "tablechart-value" ? plainLine : textHeight(layer, className) * fit;
		const middle = slice.start + slice.span / 2;
		const [sin, cos] = [Math.sin(middle), Math.cos(middle)];
		const along = (reach: number): [number, number] => [slice.cx + sin * reach, slice.cy - cos * reach];

		// On a pie, inside its slice if it fits there.
		const [insideX, insideY] = along(slice.outer * INSIDE_AT);
		const inside = pie && ask.labels !== "outside" && fitsIn(slice, insideX, insideY, textWide, line);

		// Else out along the line until the nearest point of its digits is as far from the ring at every angle; kept in the scene.
		const halfDigits = (line * DIGITS) / 2;
		const reach = reachFor(slice.outer + NUMBER_FROM, sin, cos, textWide / 2, halfDigits);
		const [outX, outY] = along(reach);
		const [x, y] = inside ? [insideX, insideY] : [Math.min(Math.max(outX, textWide / 2), width - textWide / 2), Math.min(Math.max(outY, halfDigits), height - halfDigits)];

		// A number of a slice that shows, clear of the numbers of the larger slices.
		const box: Box = [x - textWide / 2, y - line / 2, textWide, line];
		const shown = value !== null && slice.span > 0 && !ask.empty && !kept.some((other) => touches(box, other));
		if (shown) kept.push(box);

		const number: Text = {
			kind: "text",
			key: `value|${series}|0`,
			class: className,
			// Inside, with the colour of its slice in its style, as a number inside a bar, so its contrast can be measured.
			style: inside ? inkOf(series) : inkInline(series),
			row: series,
			source: { series, row: 0 },
			opacity: shown ? 1 : 0,
			x,
			y,
			text,
			fit: fit < 1 ? fit : undefined,
			around: [slice.cx, slice.cy],
			angle: middle,
			...(inside ? { data: ask.patterns?.[series] && ask.halos ? { place: "inside", "on-pattern": "" } : { place: "inside" } } : {}),
		};

		const [x1, y1] = along(slice.outer + LEADER_FROM);
		const [x2, y2] = along(slice.outer + LEADER_TO);
		const leader: Segment = { kind: "segment", key: `leader|${series}`, class: "tablechart-leader", style: "", row: series, opacity: shown && !inside ? 1 : 0, x1, y1, x2, y2, around: [slice.cx, slice.cy], angle: middle };
		marks.set(series, [number, leader]);
	}

	return slices.flatMap((_slice, series) => marks.get(series) ?? []);
};
