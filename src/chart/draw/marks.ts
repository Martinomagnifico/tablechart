// The shapes of one row as marks: turned if the chart is on its side, with keys by their order, and its number placed.
import type { Mark, Text } from "../scene";
import { turnOf } from "./chart";
import { mark } from "./mark";
import { numberPlaces } from "./number-places";
import type { NumberPlace, DrawShape } from "./types";

export interface Written {
	text: string;
	below: boolean;
	size: [number, number];
}

export interface RowMarksAsk {
	series: number;
	row: number;

	/** Its place in the chart, for the stagger: another than `row` where the rows go in groups. */
	place: number;
	across: boolean;
	opacity: number;

	/** The number of the row, or of a column after the series: as written, whether it is below zero, and its width and height. */
	written: (column?: number) => Written | null;

	/** Where a number goes without shapes: the middle of the row, at zero. */
	middle: number;
	zero: number;

	/** The colour of the number inside its circle, by the contrast method of the chart. */
	ink?: string;

	/** By key, the place inside its circle of a number that has other places first. */
	insides: Map<string, [number, number]>;
}

const shapeOf = (shape: DrawShape, name: string, ask: RowMarksAsk): Mark | null => {
	const turn = turnOf(ask.across);
	const { series, row, opacity } = ask;

	if (shape.kind === "line") {
		const [[x1, y1], [x2, y2]] = [turn(shape.x1, shape.y1), turn(shape.x2, shape.y2)];
		return mark("segment", name, series, row, { x1, y1, x2, y2, opacity });
	}

	if (shape.kind === "circle") {
		const [x, y] = turn(shape.x, shape.y);
		return mark("point", name, series, row, { x, y, size: shape.r, opacity });
	}

	if (shape.kind !== "rect") return null;
	const [[x1, y1], [x2, y2]] = [turn(shape.x, shape.y), turn(shape.x + shape.width, shape.y + shape.height)];
	return mark("box", name, series, row, { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), opacity });
};

const turnedAlone = (ask: RowMarksAsk): { x: number; y: number } => {
	const [x, y] = turnOf(ask.across)(ask.middle, ask.zero);
	return { x, y };
};

/** A number at its first place, with the others to try; only inside its circle, if no other place comes first. */
const numberOf = (drawn: DrawShape[], places: NumberPlace[], name: string, written: Written, ask: RowMarksAsk): Text[] => {
	const turn = turnOf(ask.across);
	const [width, height] = written.size;
	const { points, inside } = numberPlaces(drawn, places, { below: written.below, size: ask.across ? [height, width] : [width, height], screen: written.size, alone: [ask.middle, ask.zero] });
	// The colour chosen by contrast with its series, which it has once it is inside its circle.
	const style = ask.ink ? `--_ink: ${ask.ink};` : "";
	const text = mark("text", name, ask.series, ask.row, { x: 0, y: 0, text: written.text, opacity: ask.opacity, style });
	const inPoint = inside && turn(...inside);

	// Without room anywhere, it is still there, faded out, so the chart knows it omits the number.
	if (!points.length) return [inPoint ? { ...text, x: inPoint[0], y: inPoint[1], data: { place: "inside" } } : { ...text, ...turnedAlone(ask), opacity: 0 }];

	// Inside after other places: where those have no room, after the placing of the numbers.
	if (inPoint && ask.opacity > 0) ask.insides.set(text.key, inPoint);
	const [[x, y], ...others] = points.map((point) => turn(...point));
	return [{ ...text, x, y, ...(others.length ? { places: [[x, y], ...others].map(([px, py]) => ({ x: px, y: py })) } : {}) }];
};

/**
 * The first circle is `point` (for the crosshair), the first number of the row `value` (a shown number), and the first of a column
 * `more0`, `more1` and on; the others by their order.
 */
export const rowMarks = (drawn: DrawShape[], ask: RowMarksAsk): Mark[] => {
	const firstOf = (shape: DrawShape): string | null => {
		if (shape.kind === "circle") return "point";
		if (shape.kind !== "number") return null;
		return shape.column === undefined ? "value" : `more${shape.column}`;
	};

	const nameOf = (shape: DrawShape, index: number) => {
		const first = firstOf(shape);
		return first && drawn.findIndex((one) => firstOf(one) === first) === index ? first : `shape${index}`;
	};

	const shapes = drawn.flatMap((shape, index) => shapeOf(shape, nameOf(shape, index), ask) ?? []);

	const numbers = drawn.flatMap((shape, index) => {
		if (shape.kind !== "number") return [];
		const written = ask.written(shape.column);
		return written ? numberOf(drawn, shape.places, nameOf(shape, index), written, ask) : [];
	});

	return [...shapes, ...numbers].map((one) => ({ ...one, row: ask.place }));
};
