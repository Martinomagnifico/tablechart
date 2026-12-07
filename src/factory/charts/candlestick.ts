// A candle per row, as published: a body from the open to the close and a wick from the low to the high. A rising body is
// hollow, a falling one filled. The scale fits the prices; at a build, each candle grows the way its price went.
import { groupOf, PLAIN_CSS, rowsAndAxes, upright } from "../kit";
import type { Ask, Data } from "../data";
import type { Box, Mark, Scene, Segment } from "../scene";
import { CLOSE, HIGH, LOW, OPEN, pricesAt } from "../readers/prices";

/** The body and the two parts of the wick of a row; the wick stops at the body, so a hollow body stays empty. */
const candleOf = (data: Data, ask: Ask, row: number, x: number, width: number, at: (value: number) => number): Mark[] => {
	const prices = pricesAt(data, row);
	if (!prices) return [];
	const up = prices[CLOSE] >= prices[OPEN];

	// A body as thin as a line where open and close are the same.
	const middle = (at(prices[OPEN]) + at(prices[CLOSE])) / 2;
	const tall = Math.max(Math.abs(at(prices[OPEN]) - at(prices[CLOSE])), 1);
	let [high, top, bottom, low] = [at(prices[HIGH]), middle - tall / 2, middle + tall / 2, at(prices[LOW])];

	// Before its build or its step it has no length, at the low if it rose, at the high if it fell.
	const waits = ask.empty || !!ask.waiting?.(0, row);
	if (waits) [high, top, bottom, low] = Array(4).fill(up ? low : high);

	const base = { style: "", row, source: { row }, data: { move: up ? "up" : "down" }, opacity: waits ? 0 : 1 };
	const wick = (key: string, y1: number, y2: number): Segment => ({ ...base, kind: "segment", key: `${key}|${row}`, class: "tablechart-candle-wick", x1: x, y1, x2: x, y2 });
	const body: Box = { ...base, kind: "box", key: `candle|${row}`, class: "tablechart-candle-body", x: x - width / 2, y: top, width, height: bottom - top };
	return [wick("wick-high", high, top), wick("wick-low", bottom, low), body];
};

// A candle needs a free pixel, then its body with an outline of a pixel on each side.
export const MIN_BAND = 4;

/** Without its first `cropped` rows. */
const cropRows = (data: Data, cropped: number): Data =>
	cropped
		? {
				...data,
				names: data.names.slice(cropped),
				values: data.values.map((values) => values.slice(cropped)),
				classes: data.classes.slice(cropped),
				keys: data.keys?.slice(cropped),
			}
		: data;

/** The names and their marks of rows counted from the first one shown, moved back to the rows of the table. */
const tableRows = <T extends Mark>(marks: T[], cropped: number): T[] =>
	marks.map((mark) => {
		const row = mark.row + cropped;
		const key = mark.key.replace(/\|\d+$/, `|${row}`);
		return { ...mark, key, row, ...(mark.source ? { source: { ...mark.source, row } } : {}) };
	});

/** How many rows from the start do not fit in `width`. */
const croppedIn = (rows: number, width: number): number => Math.max(0, rows - Math.max(1, Math.floor(width / MIN_BAND)));

export const candlestickScene = (data: Data, ask: Ask, layer: Element): Scene => {
	const floating = { ...ask, floats: true, unnumbered: true };
	const whole = upright(data, floating, layer);

	// The scale fits the rows shown; its numbers take room beside the plot, so with them a few more rows may not fit.
	let cropped = croppedIn(data.names.length, whole.right - whole.left);
	let shown = cropRows(data, cropped);
	let frame = cropped ? upright(shown, floating, layer) : whole;
	const again = croppedIn(data.names.length, frame.right - frame.left);
	if (again > cropped) [cropped, shown, frame] = [again, cropRows(data, again), upright(cropRows(data, again), floating, layer)];

	const band = (frame.right - frame.left) / Math.max(shown.names.length, 1);

	// With its outline of a pixel, a body keeps a free pixel to the next candle; the middle is on a pixel, so the wick is sharp.
	const most = groupOf(band, 1, false, (ask.css ?? PLAIN_CSS).barMax).size;
	const width = Math.max(2 * Math.floor(Math.min(most, band - 2) / 2), 1);
	const middleOf = (row: number) => Math.round(frame.left + (row - cropped + 0.5) * band) + 0.5;
	const candles = data.names.slice(cropped).flatMap((_name, index) => candleOf(data, ask, cropped + index, middleOf(cropped + index), width, frame.at));

	const waiting = ask.waiting;
	const shownAsk = waiting && cropped ? { ...ask, waiting: (series: number, row: number) => waiting(series, row + cropped) } : ask;
	const { axes, names, rowMarks } = rowsAndAxes(frame, shown, shownAsk, layer, { across: false, band, gutter: 0 });
	const plot = { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom };
	const marks = [...axes.under, ...tableRows(rowMarks, cropped), ...candles, ...axes.over, ...axes.texts, ...tableRows(names, cropped)];
	return { width: frame.width, height: frame.height, marks, plot, needs: frame.needs, value: { atOf: frame.atOf, across: false, low: frame.low, cut: frame.cut }, cropped };
};
