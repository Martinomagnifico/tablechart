// The sketch of one row as marks: turned if the chart is on its side, with keys by their order, and its number placed.
import type { Mark } from "../scene";
import { boundsOf } from "./bounds";
import { turnOf } from "./chart";
import { mark } from "./mark";
import type { Sketch } from "./types";

export interface RowMarksAsk {
	series: number;
	row: number;
	across: boolean;
	opacity: number;

	/** The number as written, whether its value is below zero, and its width and height. */
	text: string;
	below: boolean;
	textSize: [number, number];

	/** Where a number goes without shapes: the middle of the row, at zero, in the sketch. */
	middle: number;
	zero: number;
}

// Between the shapes of a row and its number, in pixels.
const GAP = 5;

const shapeOf = (sketch: Sketch, name: string, ask: RowMarksAsk): Mark | null => {
	const turn = turnOf(ask.across);
	const { series, row, opacity } = ask;

	if (sketch.kind === "line") {
		const [[x1, y1], [x2, y2]] = [turn(sketch.x1, sketch.y1), turn(sketch.x2, sketch.y2)];
		return mark("segment", name, series, row, { x1, y1, x2, y2, opacity });
	}

	if (sketch.kind === "circle") {
		const [x, y] = turn(sketch.x, sketch.y);
		return mark("point", name, series, row, { x, y, size: sketch.r, opacity });
	}

	if (sketch.kind !== "rect") return null;
	const [[x1, y1], [x2, y2]] = [turn(sketch.x, sketch.y), turn(sketch.x + sketch.width, sketch.y + sketch.height)];
	return mark("box", name, series, row, { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), opacity });
};

/** Past the shapes of the row, up or (below zero) down the sketch: above or under them, or on its side, after or before them. */
const numberPlace = (shapes: Mark[], ask: RowMarksAsk): [number, number] => {
	const bounds = shapes.length ? boundsOf(shapes) : null;
	const [x, y] = turnOf(ask.across)(ask.middle, ask.zero);
	const [width, height] = ask.textSize;

	if (ask.across) {
		const edge = ask.below ? (bounds?.left ?? x) - GAP - width / 2 : (bounds?.right ?? x) + GAP + width / 2;
		return [edge, y];
	}

	const edge = ask.below ? (bounds?.bottom ?? y) + GAP + height / 2 : (bounds?.top ?? y) - GAP - height / 2;
	return [x, edge];
};

/** The first circle is `point` (for the crosshair), the first number `value` (a shown number); the others by their order. */
export const rowMarks = (sketches: Sketch[], ask: RowMarksAsk): Mark[] => {
	const firsts = { circle: "point", number: "value" } as Partial<Record<Sketch["kind"], string>>;
	const nameOf = (sketch: Sketch, index: number) => (sketches.findIndex((one) => one.kind === sketch.kind) === index && firsts[sketch.kind]) || `shape${index}`;
	const shapes = sketches.flatMap((sketch, index) => shapeOf(sketch, nameOf(sketch, index), ask) ?? []);

	const numbers = sketches.flatMap((sketch, index) => {
		if (sketch.kind !== "number") return [];
		const [x, y] = sketch.x === undefined || sketch.y === undefined ? numberPlace(shapes, ask) : turnOf(ask.across)(sketch.x, sketch.y);
		return [mark("text", nameOf(sketch, index), ask.series, ask.row, { x, y, text: ask.text, opacity: ask.opacity })];
	});

	return [...shapes, ...numbers];
};
