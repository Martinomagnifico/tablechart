// The size of the plot, the room for the names and the numbers of the axis, and the value scale, in pixels.
import type { Ask, Data } from "./data";
import { reachOf } from "./data";
import { written } from "./format";
import { clearScale, niceScale } from "./scale";
import { askOf, type BothScales, bothScales, numberedFor, onRight, seriesOn, valuesOf } from "./sides";
import type { Scale } from "../js/scale/axis";
import { decimalsIn } from "../js/shared/format";
import { heightRange } from "../js/shared/settings";

// Made when first measured, so the module also loads where there is no page, such as in the tests.
let context: CanvasRenderingContext2D | null | undefined;

// The font of an element, read once per layout: reading the style for each of thousands of names is slow on a phone.
const fonts = new WeakMap<Element, string>();

const fontOf = (element: Element): string => {
	const known = fonts.get(element);
	if (known) return known;

	const style = getComputedStyle(element);
	const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	fonts.set(element, font);
	queueMicrotask(() => fonts.delete(element));
	return font;
};

// A hidden text of each class in the layer of the texts, so a name, a number and a number of the axis each have their own size.
const probes = new WeakMap<Element, Map<string, Element>>();

const probeOf = (layer: Element, className: string): Element => {
	const made = probes.get(layer) ?? new Map<string, Element>();
	probes.set(layer, made);
	let probe = made.get(className);

	if (!probe) {
		probe = document.createElement("span");
		probe.className = `${className} tf-probe`;
		probe.setAttribute("aria-hidden", "true");
		layer.append(probe);
		made.set(className, probe);
	}

	return probe;
};

/** The font size of a text of `className`. */
export const textSize = (layer: Element, className: string): number => Number.parseFloat(getComputedStyle(probeOf(layer, className)).fontSize);

/** The height of a line of text of `className`. */
export const textHeight = (layer: Element, className: string): number => textSize(layer, className) * 1.25;

// Widths measured before, by font and text: a layout measures the same names again on every resize and toggle.
const widths = new Map<string, number>();

/** How wide a text of `className`, such as `tf-name`, is in the layer of the texts, without putting it on the page. */
export const textWidth = (text: string, layer: Element, className: string): number => {
	context ??= document.createElement("canvas").getContext("2d");
	if (!context) return text.length * 8;
	const font = fontOf(probeOf(layer, className));
	const key = `${font}|${text}`;
	const known = widths.get(key);
	if (known !== undefined) return known;

	context.font = font;
	const width = context.measureText(text).width;
	widths.set(key, width);
	return width;
};

// ---------------------------------------------------------------------------------------------------------------------------------

export interface Frame {
	width: number;
	height: number;

	/** The height of a line of text. */
	line: number;

	/** From a value to its place along the value axis. */
	at: (value: number) => number;

	/** The lowest value of the scale, where a value rests when it is off, and the highest. */
	low: number;
	high: number;

	/** Where the value axis starts and ends: the bottom and top of a column chart, the left and right of a bar chart. */
	start: number;
	end: number;

	/** Where the marks go: inside the room for the names, the numbers of the axis and a number past a bar. */
	left: number;
	right: number;
	top: number;
	bottom: number;

	/** The numbers of the axis that are clear of each other, and how each is written. */
	ticks: number[];
	tickText: (value: number) => string;

	/** The side of the numbers of the value axis, or null without them. */
	axis: "left" | "right" | null;

	/** Whether a number of the axis is shown; its gridline always is. */
	numbered: (value: number) => boolean;

	/** From a value of a series to its place: on the right axis for a series with `data-axis="right"`. */
	atOf: (series: number) => (value: number) => number;

	/** The axis on the right, while series on both sides are on. */
	second: Second | null;
}

export interface Second {
	at: (value: number) => number;
	low: number;
	high: number;
	ticks: number[];
	tickText: (value: number) => string;
	numbered: (value: number) => boolean;

	/** The room its numbers take. */
	room: number;

	/** The names of the series of each axis, over it. */
	titles: [string, string];
}

// The plot is this share of its width high, as in the published library (`--_room`), within `--tablechart-min-height` and `--tablechart-max-height`.
const ASPECT = 0.38;

// Between the plot and its names, and under the lowest value, in pixels.
export const NAMES_GAP = 7;
const FLOOR = 2;

/** The height of the plot, and the height its share of the width asks for before the minimum, which sets the steps of two axes. */
const plotHeightOf = (layer: Element, width: number, aspect = ASPECT): [number, number] => {
	const figure = layer.closest("figure");
	if (!(figure instanceof HTMLElement)) return [Math.max(width * aspect, 200), width * aspect];

	const share = Number.parseFloat(getComputedStyle(figure).getPropertyValue("--_room")) || aspect;
	const [least, most] = heightRange(figure, 1);
	const shaped = least === most ? most : Math.min(width * share, most);
	return [Math.min(Math.max(width * share, least), most), shaped];
};

// Between a number of the axis and the axis, with its short mark, in pixels.
export const TICK_GAP = 8;

// About one step of the scale per this many lines of text of the height of a column chart, or the width of a bar chart.
const STEP_UP = 3 / 1.3;
const STEP_ACROSS = 9 / 1.3;

/** How the numbers of the axis are written: as its first series writes its numbers, with the decimals the steps need. */
const tickTextOf = (data: Data, ticks: number[], first = 0): ((value: number) => string) => {
	const format = data.formats[first] ?? { prefix: "", suffix: "", decimals: 0 };
	const decimals = ticks.reduce((most, value) => Math.max(most, decimalsIn(String(value))), 0);
	return (value) => written(value, format, decimals);
};

const lineOf = (layer: Element): number => Number.parseFloat(getComputedStyle(layer).fontSize) * 1.3;

/** The room for the numbers of an axis: the widest one that is shown, and the gap to the axis. */
const roomOf = (ticks: number[], tickText: (value: number) => string, numbered: (value: number) => boolean, layer: Element): number =>
	ticks.filter(numbered).reduce((widest, value) => Math.max(widest, textWidth(tickText(value), layer, "tf-tick")), 0) + TICK_GAP;

/** From a value to its height, with the scale from `start` (its lowest) to `end` (its highest). */
const heightOf = (scale: Scale, start: number, end: number): ((value: number) => number) => {
	const per = (start - end) / (scale.max - scale.min);
	return (value) => start - (value - scale.min) * per;
};

/** The scale of one axis; with numbers along it or gridlines, it ends on a number that is shown. */
/**
 * Without numbers along the axis or gridlines, a scale that reaches zero ends at the values, as in the published library: a
 * little past them for columns (`room`), at them for bars, which have their numbers after them.
 */
const bareScale = (low: number, high: number, room: number): Scale => ({ min: low * room, max: high * room || 1, step: 0, ticks: [] });

const oneScale = (data: Data, ask: Ask, numbers: boolean, height: number, length: number, line: number): Scale => {
	const [low, high] = reachOf(data, ask);
	if (!numbers && !ask.grid && !ask.floats) return bareScale(low, high, 1.02);
	const nice = niceScale(low, high, height, line * STEP_UP);
	return numbers || ask.grid ? clearScale(low, high, nice, length, () => line * 1.2) : nice;
};

/** The axis on the right, for the series on it, with the names of the series of each side as titles. */
const secondOf = (data: Data, ask: Ask, sides: BothScales, start: number, end: number, layer: Element): Second => {
	const rightOn = seriesOn(data, ask, true);
	const tickText = tickTextOf(data, sides.rightTicks, rightOn[0]);
	const numbered = numberedFor(valuesOf(data, rightOn));
	const titleOf = (right: boolean) => data.series.flatMap((one, series) => (onRight(ask, series) === right ? [one.name] : [])).join(", ");
	const room = roomOf(sides.rightTicks, tickText, numbered, layer);
	return { at: heightOf(sides.right, start, end), low: sides.right.min, high: sides.right.max, ticks: sides.rightTicks, tickText, numbered, room, titles: [titleOf(false), titleOf(true)] };
};

/** Columns and lines: the values go up, with room above for a number, under the plot for the names, and beside it for the axis. */
export const upright = (data: Data, ask: Ask, layer: Element): Frame => {
	const line = lineOf(layer);
	const [plot, shaped] = plotHeightOf(layer, ask.width);
	const height = plot + NAMES_GAP + textHeight(layer, "tf-name");

	// With series on the right, the numbers are on both sides; with the series of one side all off, on the side that is on.
	const twoSided = (ask.right?.size ?? 0) > 0;
	const [leftOn, rightOn] = [seriesOn(data, ask, false), seriesOn(data, ask, true)];
	const both = twoSided && leftOn.length > 0 && rightOn.length > 0;
	const axis = twoSided ? (leftOn.length || !rightOn.length ? "left" : "right") : ask.axis;

	// Below zero, a column has its number under it, inside the plot. With two axes, their titles go above the plot.
	const under = !ask.floats && reachOf(data, ask)[0] < 0 ? textHeight(layer, "tf-value") + 4 : 0;
	const titles = both ? textHeight(layer, "tf-axis-title") + 4 : 0;
	const [start, end] = [plot - FLOOR - under - (ask.footroom ?? 0), Math.max(line * 1.4, ask.headroom ?? 0) + titles];

	// Two axes take their steps from the height that the width asks for, as in the published library.
	const sides = both ? bothScales(data, ask, Math.max(shaped / (line * STEP_UP), 2), start - end, () => line * 1.2) : null;
	const scale = sides?.left ?? oneScale(data, twoSided ? askOf(data, ask, axis === "right") : ask, !!axis, height, start - end, line);
	const ticks = sides?.leftTicks ?? scale.ticks;
	const tickText = tickTextOf(data, ticks, twoSided ? ((axis === "right" ? rightOn : leftOn)[0] ?? 0) : 0);
	const numbered = both ? numberedFor(valuesOf(data, leftOn)) : () => true;
	const second = sides && secondOf(data, ask, sides, start, end, layer);

	const room = axis ? roomOf(ticks, tickText, numbered, layer) : 0;
	const [left, right] = axis === "right" ? [0, ask.width - room] : [room, ask.width - (second?.room ?? ask.endRoom ?? 0)];
	const at = heightOf(scale, start, end);
	const atOf = (series: number) => (second && onRight(ask, series) ? second.at : at);
	return { width: ask.width, height, line, start, end, low: scale.min, high: scale.max, at, left, right, top: end, bottom: start + (ask.footroom ?? 0), ticks, tickText, axis, numbered, atOf, second };
};

/** Bars: the values go to the right, with the names before them, room after them for a number, and under them for the axis. */
// Between the end of a bar and its number, in pixels.
export const BAR_VALUE_GAP = 6;

// A bar chart is half as high as it is wide, as in the published library, or as high as its rows need.
const SIDEWAYS_ASPECT = 0.5;

/**
 * The height a row of bars needs, as in the published library: room for a number per bar, more for a group or a stack, which
 * take only part of their row; and room for its name.
 */
const rowHeightOf = (data: Data, ask: Ask, layer: Element): number => {
	const bar = textHeight(layer, "tf-value") * 1.1;
	const count = data.series.length;
	const band = count > 1 && !ask.stacked ? (bar * (count + 0.15 * (count - 1))) / 0.7 : ask.stacked ? bar / 0.58 : bar;
	return Math.max(band, textHeight(layer, "tf-name") * 1.2);
};

export const sideways = (data: Data, ask: Ask, layer: Element, gutter: number): Frame => {
	const line = lineOf(layer);
	const bottom = Math.max(plotHeightOf(layer, ask.width, SIDEWAYS_ASPECT)[0], data.names.length * rowHeightOf(data, ask, layer));
	const height = bottom + (ask.axis ? line * 1.4 : 0);
	const [low, high] = reachOf(data, ask);
	const format = data.formats[0] ?? { prefix: "", suffix: "", decimals: 0 };
	const roomAfter = textWidth(written(high, format), layer, "tf-value") + line;
	const end = ask.width - roomAfter;
	const nice = niceScale(low, high, ask.width, line * STEP_ACROSS);
	const tickText = tickTextOf(data, nice.ticks);
	const scaleFor = (start: number) =>
		ask.axis || ask.grid ? clearScale(low, high, nice, end - start, (value) => textWidth(tickText(value), layer, "tf-tick") + TICK_GAP) : bareScale(low, high, 1);

	// Below zero, a bar has its number before its end, apart from the bar and the names; the plot starts later only as far as that needs.
	const needed = low < 0 ? textWidth(written(low, format), layer, "tf-value") + 2 * BAR_VALUE_GAP : 0;
	const share = (scale: Scale) => (low - scale.min) / (scale.max - scale.min);
	const startFor = (scale: Scale) => Math.max(gutter, (needed + gutter - share(scale) * end) / (1 - share(scale)));
	const start = startFor(scaleFor(gutter));
	const scale = scaleFor(start);
	const { ticks } = scale;
	const per = (end - start) / (scale.max - scale.min);
	const at = (value: number) => start + (value - scale.min) * per;
	return { width: ask.width, height, line, start, end, low: scale.min, high: scale.max, at, left: start, right: end, top: 0, bottom, ticks, tickText, axis: ask.axis, numbered: () => true, atOf: () => at, second: null };
};
