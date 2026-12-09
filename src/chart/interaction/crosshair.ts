// The crosshair of `tooltip: "crosshair"` as a scene change: a line down through the row, one across through the nearest point,
// a dot on each line, the values at the side of the value axis and the name of the row at the foot, over the names there.
import { inkOf } from "../charts/common";
import type { Data } from "../data";
import { written } from "../format";
import { textSize, textWidth } from "../measure";
import type { Mark, Point, Run, Scene, Segment, Text } from "../scene";

export interface CrossAsk {
	data: Data;
	row: number;

	/** Where the pointer is up the plot, in pixels: the line across goes through the point nearest to it. */
	near: number;
	layer: Element;
	axis: "left" | "right" | null;

	/** Per series, the colour of text on that series, for its value. */
	inks: string[];

	/** The full name of the row, and the colour of the text of the chart, which is its background. */
	title: string;
	text: string;

	/** Shown by a finger, so the name goes above the plot, where the thumb does not cover it. */
	touch?: boolean;
}

// The keys of the marks of the crosshair start with this.
export const CROSS = "cross|";

// Between a label and the axis line, and between the name on a touch screen and the top of the plot, in pixels.
const SHIFT = 1;
const TOP_GAP = 4;

const LINE = "tablechart-crosshair-line";
export const VALUE = "tablechart-crosshair-value";
const NAME = "tablechart-crosshair-name";

interface Crossed {
	series: number;
	x: number;
	y: number;
}

// Each series that shows at the row, with its point there; once, as an area has its fill and its line.
const crossedOf = (scene: Scene, row: number): Crossed[] => {
	const found = new Map<number, Crossed>();

	for (const mark of scene.marks) {
		if (mark.kind !== "run" || mark.opacity <= 0 || mark.into || mark.source?.series === undefined) continue;
		const run = mark as Run;
		if (run.gaps[row] || run.xs[row] === undefined || found.has(mark.source.series)) continue;
		found.set(mark.source.series, { series: mark.source.series, x: run.xs[row], y: run.tops[row] });
	}

	// The points of a type without lines, by their key.
	for (const mark of scene.marks) {
		const series = mark.source?.series;
		if (mark.kind !== "point" || mark.opacity <= 0 || series === undefined || found.has(series) || mark.key !== `point|${series}|${row}`) continue;
		found.set(series, { series, x: mark.x, y: mark.y });
	}

	return [...found.values()];
};

export const lineOf = (key: string, row: number, x1: number, y1: number, x2: number, y2: number): Segment => ({ kind: "segment", key: `${CROSS}${key}`, class: LINE, style: "", row, opacity: 1, x1, y1, x2, y2 });

// The point of a series at the row as a dot of the crosshair, as its marker, or a circle where the line has none.
const dotOf = (scene: Scene, { series, x, y }: Crossed, row: number): Point | null => {
	const point = scene.marks.find((mark): mark is Point => mark.kind === "point" && mark.key === `point|${series}|${row}`);
	if (!point) return null;
	return { ...point, key: `${CROSS}point|${series}`, class: `${point.class} tablechart-crosshair-point`, x, y, opacity: 1 };
};

// ---------------------------------------------------------------------------------------------------------------------------------

// The size of a label with its padding (0.1em by 0.25em) and border (1px), as in tablechart.css; its lines are 1em high.
export const sizeOf = (text: string, layer: Element, className: string): [number, number] => {
	const size = textSize(layer, className);
	return [textWidth(text, layer, className) + 0.5 * size + 2, 1.2 * size + 2];
};

// Labels at their heights, pushed apart where they would touch, and kept between `top` and `bottom`.
const spread = (wanted: number[], height: number, top: number, bottom: number): number[] => {
	const order = wanted.map((_y, index) => index).sort((one, other) => wanted[one] - wanted[other]);
	const placed = [...wanted];
	let lowest = top + height / 2 - height;

	for (const index of order) {
		placed[index] = Math.max(placed[index], lowest + height);
		lowest = placed[index];
	}

	const over = Math.max(0, lowest - (bottom - height / 2));
	return placed.map((y) => Math.max(top + height / 2, y - over));
};

/** The middle of a value label of `width`, against the axis line, or inside the plot without an axis. */
export const valueX = (axis: CrossAsk["axis"], plot: NonNullable<Scene["plot"]>, width: number): number =>
	axis === "left" ? plot.left - SHIFT - width / 2 : axis === "right" ? plot.right + SHIFT + width / 2 : plot.left + width / 2;

const valuesOf = (crossed: Crossed[], ask: CrossAsk, plot: NonNullable<Scene["plot"]>, height: number): Text[] => {
	const texts = crossed.map(({ series }) => written(ask.data.values[series][ask.row] ?? 0, ask.data.formats[series]));
	const sizes = texts.map((text) => sizeOf(text, ask.layer, VALUE));
	const tall = Math.max(0, ...sizes.map((size) => size[1]));

	// Inside the drawing, not only the plot, so a label at the top value is still centred on its line.
	const ys = spread(crossed.map((one) => one.y), tall, 0, height);

	return crossed.map(({ series }, index) => {
		const width = sizes[index][0];
		const x = valueX(ask.axis, plot, width);
		const style = `${inkOf(series)} --_ink: ${ask.inks[series] || "currentColor"};`;
		return { kind: "text", key: `${CROSS}value|${series}`, class: VALUE, style, row: ask.row, opacity: 1, x, y: ys[index], text: texts[index] };
	});
};

// The name of the row at the foot, where the names are, inside the chart; the names it covers are hidden while it shows.
export const nameOf = (scene: Scene, ask: CrossAsk, x: number): { name: Text; covered: Set<string> } => {
	const names = scene.marks.filter((mark): mark is Text => mark.kind === "text" && mark.key.startsWith("name|"));
	const under = names.find((mark) => mark.key === `name|${ask.row}` && mark.opacity > 0) ?? names.find((mark) => mark.opacity > 0);
	const plot = scene.plot ?? { left: 0, top: 0, right: scene.width, bottom: scene.height };
	const [width, height] = sizeOf(ask.title, ask.layer, NAME);
	const middle = Math.min(Math.max(x, width / 2), scene.width - width / 2);
	// A row without a name of its own, between the names shown, still gets the height of the names.
	const y = ask.touch ? plot.top - height / 2 - TOP_GAP : (under?.y ?? plot.bottom + height / 2);
	const name: Text = { kind: "text", key: `${CROSS}name`, class: NAME, style: `--_text: ${ask.text};`, row: ask.row, opacity: 1, x: middle, y, text: ask.title };

	const covered = new Set(
		scene.marks.flatMap((mark) => {
			if (mark.kind !== "text" || !mark.key.startsWith("name|") || mark.opacity <= 0) return [];
			const half = (textWidth(mark.text, ask.layer, "tablechart-name") * (mark.fit ?? 1)) / 2;
			const apart = mark.x + half < middle - width / 2 || mark.x - half > middle + width / 2 || Math.abs(mark.y - y) > height;
			return apart ? [] : [mark.key];
		})
	);

	return { name, covered };
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** `scene` with the crosshair of `ask.row`, or as it is if no line shows at that row. */
export const withCrosshair = (scene: Scene, ask: CrossAsk): Scene => {
	const crossed = crossedOf(scene, ask.row);
	if (!crossed.length) return scene;

	const plot = scene.plot ?? { left: 0, top: 0, right: scene.width, bottom: scene.height };
	const nearest = crossed.reduce((best, one) => (Math.abs(one.y - ask.near) < Math.abs(best.y - ask.near) ? one : best));
	const x = nearest.x;
	// On a touch screen the line down goes up to its name above the plot.
	const top = ask.touch ? plot.top - TOP_GAP : plot.top;
	const lines = [lineOf("down", ask.row, x, top, x, plot.bottom), lineOf("across", ask.row, plot.left, nearest.y, plot.right, nearest.y)];
	const dots = crossed.flatMap((one) => dotOf(scene, one, ask.row) ?? []);
	const { name, covered } = nameOf(scene, ask, x);

	// The lines go just over the gridlines, under the marks; the dots over the marks, and the labels over the texts.
	const lastGrid = scene.marks.reduce((last, mark, index) => (mark.class.includes("tablechart-grid") ? index : last), -1);
	const marks: Mark[] = scene.marks.map((mark) => (covered.has(mark.key) ? { ...mark, opacity: 0 } : mark));
	marks.splice(lastGrid + 1, 0, ...lines);
	return { ...scene, marks: [...marks, ...dots, ...valuesOf(crossed, ask, plot, scene.height), name] };
};
