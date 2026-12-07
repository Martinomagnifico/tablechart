// The crosshair of a candlestick chart, as published: a line down through the candle, and a line across that follows the
// pointer, with the value of the scale there. Within 8 pixels of the open, high, low or close, it goes to that price, with a dot.
import { CROSS, inkerOf, lineOf, nameOf, rgbOf, sizeOf, VALUE, valueX, written } from "../kit";
import type { CrossAsk } from "../interaction/crosshair";
import { CLOSE, pricesAt } from "../readers/prices";
import type { Mark, Point, Scene, Text } from "../scene";

// How close the pointer goes to a price before the line goes to it, in pixels; and the room the line down leaves round a candle.
const SNAP = 8;
const AROUND = 4;

/** From a place up the plot back to the value of the scale there. */
const valueAt = (scene: Scene, y: number): number => {
	const at = scene.value?.atOf(0) ?? ((value: number) => value);
	const low = scene.value?.low ?? 0;
	return low + (y - at(low)) / (at(low + 1) - at(low));
};

/** The label of a value at the axis: in the colour of the candle at a price, else in the colour of the text, with an ink that stands out on it. */
const labelOf = (ask: CrossAsk, plot: NonNullable<Scene["plot"]>, text: string, y: number, colour: string): Text => {
	const figure = ask.layer.closest("figure");
	const ink = figure ? inkerOf(figure)(rgbOf(colour)) : "var(--_backdrop)";
	const x = valueX(ask.axis, plot, sizeOf(text, ask.layer, VALUE)[0]);
	return { kind: "text", key: `${CROSS}value`, class: VALUE, style: `--_color: ${colour}; --_ink: ${ink};`, row: ask.row, opacity: 1, x, y, text };
};

export const candleCross = (scene: Scene, ask: CrossAsk): Scene => {
	const prices = pricesAt(ask.data, ask.row);
	const body = scene.marks.find((mark) => mark.key === `candle|${ask.row}` && mark.kind === "box");
	if (!prices || !body || body.kind !== "box") return scene;

	const plot = scene.plot ?? { left: 0, top: 0, right: scene.width, bottom: scene.height };
	const at = scene.value?.atOf(0) ?? ((value: number) => value);
	const x = body.x + body.width / 2;
	const ys = prices.map(at);

	// The price nearest to the pointer, if it is close enough.
	const nearest = ys.reduce((best, y, index) => (Math.abs(y - ask.near) < Math.abs(ys[best] - ask.near) ? index : best), 0);
	const snapped = Math.abs(ys[nearest] - ask.near) <= SNAP;
	const y = snapped ? ys[nearest] : Math.min(Math.max(ask.near, plot.top), plot.bottom);

	// The line down stops a little before the candle and starts again after it.
	const [high, low] = [Math.min(...ys), Math.max(...ys)];
	const down = [lineOf("down", ask.row, x, plot.top, x, high - AROUND), lineOf("down-low", ask.row, x, low + AROUND, x, plot.bottom)].filter((line) => line.y2 > line.y1);
	const lines = [...down, lineOf("across", ask.row, plot.left, y, plot.right, y)];

	// At a price, its value as the table writes it, in the colour of the candle; else the value of the scale, as the closes are written.
	const element = ask.layer.parentElement?.querySelector(`.tablechart-candle-body[data-row="${ask.row + 1}"]`);
	const colour = snapped && element ? getComputedStyle(element).stroke : ask.text;
	const decimals = ask.data.formats.reduce((most, format) => Math.max(most, format.decimals), 0);
	const text = snapped ? written(prices[nearest], ask.data.formats[nearest]) : written(valueAt(scene, y), ask.data.formats[CLOSE], decimals);
	const dot: Point = { kind: "point", key: `${CROSS}point`, class: "tablechart-point tablechart-crosshair-point", style: `--_color: ${colour};`, row: ask.row, opacity: 1, x, y, shape: "circle", open: false, size: 3 };
	const { name, covered } = nameOf(scene, ask, x);

	// The lines go just over the gridlines, under the candles; the dot over them, and the labels over the texts.
	const lastGrid = scene.marks.reduce((last, mark, index) => (mark.class.includes("tablechart-grid") ? index : last), -1);
	const marks: Mark[] = scene.marks.map((mark) => (covered.has(mark.key) ? { ...mark, opacity: 0 } : mark));
	marks.splice(lastGrid + 1, 0, ...lines);
	return { ...scene, marks: [...marks, ...(snapped ? [dot] : []), labelOf(ask, plot, text, y, colour), name] };
};
