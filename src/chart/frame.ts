// The size of the plot, the room for the names and the numbers of the axis, and the value scale, in pixels.
import type { Ask, Data } from "./data";
import type { Needs } from "./group/members";
import { minBarBand } from "./charts/bar-fit";
import { SINGLE } from "./charts/group";
import { NAMES_LEAST, wrapOf } from "./charts/names-wrap";
import { slotsOf } from "./row-groups";
import { reachOf } from "./data";
import { written } from "./format";
import { clearScale, clearTicks, niceScale, setScale, steadyScale } from "./scale/nice";
import { askOf, type BothScales, bothScales, numberedFor, onRight, seriesOn, valuesOf } from "./sides";
import type { Scale } from "./scale/axis";
import { decimalsIn } from "./shared/format";
import { lineHeight, textHeight, textWidth } from "./measure";
import { type CssSettings, PLAIN_CSS } from "./css-settings";
import { cutOf, cutScale, outsideCut, type ScaleCut } from "./scale-cut";
import { classedHeight, classedWidth } from "./value-class";

export interface Frame {
	width: number;
	height: number;

	/** The height of a line of text, and of the row of names under columns, higher if a name wraps. */
	line: number;
	nameRow?: number;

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

	/** The values of the gridlines: at the numbers of the axis, and between them where there is room. */
	grid: number[];
	tickText: (value: number) => string;

	/** The side of the numbers of the value axis, or null without them. */
	axis: "left" | "right" | null;

	/** Whether a number of the axis is shown; its gridline always is. */
	numbered: (value: number) => boolean;

	/** From a value of a series to its place: on the right axis for a series with `data-axis="right"`. */
	atOf: (series: number) => (value: number) => number;

	/** The axis on the right, while series on both sides are on. */
	second: Second | null;

	/** The values go across, as on a bar chart. */
	across: boolean;

	/** What the chart needs of its own, for a group with one scale. */
	needs?: Needs;

	/** The break in the scale, if it has one. */
	cut: ScaleCut | null;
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
export const plotHeightOf = ({ fill, room, heights }: CssSettings, width: number, aspect = ASPECT): [number, number] => {
	if (fill !== undefined) return [fill, fill];

	const share = room || aspect;
	const [least, most] = heights;
	const shaped = least === most ? most : Math.min(width * share, most);
	return [Math.min(Math.max(width * share, least), most), shaped];
};

// Between a number of the axis and the axis, with its short mark, in pixels.
export const TICK_GAP = 8;

// About one step of the scale per this many lines of text of the height of a column chart, or the width of a bar chart.
const STEP_UP = 3 / 1.3;
const STEP_ACROSS = 9 / 1.3;

/**
 * How the numbers of the axis are written: as its first series writes its numbers, with the decimals the steps need. A scale that
 * floats, as for prices, has the decimals of the table too, as published.
 */
const tickTextOf = (data: Data, ticks: number[], first = 0, floats = false): ((value: number) => string) => {
	const format = data.formats[first] ?? { prefix: "", suffix: "", decimals: 0 };
	const inTable = floats ? data.formats.reduce((most, one) => Math.max(most, one.decimals), 0) : 0;
	const decimals = ticks.reduce((most, value) => Math.max(most, decimalsIn(String(value))), inTable);
	return (value) => written(data.stack ? Math.abs(value) : value, format, decimals);
};

/** The room for the numbers of an axis: the widest one that is shown, and the gap to the axis. */
const roomOf = (ticks: number[], tickText: (value: number) => string, numbered: (value: number) => boolean, layer: Element): number =>
	ticks.filter(numbered).reduce((widest, value) => Math.max(widest, textWidth(tickText(value), layer, "tablechart-tick")), 0) + TICK_GAP;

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

// The numbers of a set scale may be this close, in lines of text, so more of those that were asked for show.
const SET_APART = 0.9;

/** The lowest and highest value of the scale, of all charts of a group with one scale. */
const agreedReach = (data: Data, ask: Ask): [number, number] => {
	const [low, high] = reachOf(data, ask);
	return ask.agreed ? [Math.min(low, ask.agreed.low), Math.max(high, ask.agreed.high)] : [low, high];
};

const oneScale = (data: Data, ask: Ask, numbers: boolean, height: number, length: number, line: number): Scale => {
	const [low, high] = agreedReach(data, ask);

	if (ask.scale) {
		// From zero, or on lines from the lowest value.
		const values = valuesOf(data, data.series.flatMap((_one, series) => (ask.off.has(series) ? [] : [series])));
		const least = ask.openFoot ? values.reduce((lowest, value) => Math.min(lowest, value), Infinity) : low;
		const set = setScale(ask.scale, least, high, Math.max(height / (line * STEP_UP), 2));
		return { ...set, ticks: clearTicks(set, length, () => line * SET_APART) };
	}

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

/** The reach of a chart for its group. */
const reachNeeds = (data: Data, ask: Ask): Pick<Needs, "low" | "high"> => {
	const [low, high] = reachOf(data, ask);
	return { low, high };
};

/** Columns and lines: the values go up, with room above for a number, under the plot for the names, and beside it for the axis. */
export const upright = (data: Data, ask: Ask, layer: Element): Frame => {
	const line = lineHeight(layer);
	const [own, shaped] = plotHeightOf(ask.css ?? PLAIN_CSS, ask.width, ask.aspect);
	const plot = Math.max(own, ask.agreed?.plot ?? 0);
	const gap = ask.css?.nameGap ?? NAMES_GAP;
	// The scale counts its steps from the height with one line of names.
	const height = plot + gap + textHeight(layer, "tablechart-name");

	// With series on the right, the numbers are on both sides; with the series of one side all off, on the side that is on.
	const twoSided = (ask.right?.size ?? 0) > 0;
	const [leftOn, rightOn] = [seriesOn(data, ask, false), seriesOn(data, ask, true)];
	const both = twoSided && leftOn.length > 0 && rightOn.length > 0;
	const axis = twoSided ? (leftOn.length || !rightOn.length ? "left" : "right") : ask.axis;

	// Below zero, a column has its number under it, inside the plot. With two axes, their titles go above the plot.
	const under = !ask.floats && reachOf(data, ask)[0] < 0 ? textHeight(layer, "tablechart-value") + 4 : 0;
	const titles = both ? textHeight(layer, "tablechart-axis-title") + 4 : 0;
	const needs: Needs = { ...reachNeeds(data, ask), plot: own, above: (ask.unnumbered ? line / 2 : Math.max(line * 1.4, ask.headroom ?? 0, classedHeight(data, layer) + 4)) + titles + (ask.outerRoom ?? 0) + (ask.noteRoom ?? 0), below: FLOOR + under + (ask.footroom ?? 0) };
	const below = Math.max(needs.below, ask.agreed?.below ?? 0);
	const [start, end] = [plot - below, Math.max(needs.above, ask.agreed?.above ?? 0)];

	// Two axes take their steps from the height that the width asks for, as in the published library.
	const sides = both ? bothScales(data, ask, Math.max(shaped / (line * STEP_UP), 2), start - end, () => line * 1.2) : null;
	const scale = sides?.left ?? oneScale(data, twoSided ? { ...askOf(data, ask, axis === "right"), scale: axis === "right" ? undefined : ask.scale } : ask, !!axis, height, start - end, line);
	const cut = sides || scale.min !== 0 ? null : cutOf(ask, scale.max, ...reachOf(data, ask));
	const ticks = (sides?.leftTicks ?? scale.ticks).filter((value) => outsideCut(cut, value));
	const tickText = tickTextOf(data, ticks, twoSided ? ((axis === "right" ? rightOn : leftOn)[0] ?? 0) : 0, ask.floats);
	const numbered = both ? numberedFor(valuesOf(data, leftOn)) : () => true;
	const second = sides && secondOf(data, ask, sides, start, end, layer);

	const room = axis ? roomOf(ticks, tickText, numbered, layer) : 0;
	const [left, right] = axis === "right" ? [0, ask.width - room] : [room, ask.width - (second?.room ?? ask.endRoom ?? 0)];
	const at = cut ? cutScale(cut, scale.max, start, start - end, -1) : heightOf(scale, start, end);
	const atOf = (series: number) => (second && onRight(ask, series) ? second.at : at);
	const grid = ticks.filter((value) => outsideCut(cut, value));
	// Names that repeat, such as a year over its months, take the room of their run and do not wrap.
	const repeats = data.names.some((name, row) => row > 0 && name === data.names[row - 1]);
	const wrap = repeats ? null : wrapOf(data.names, (right - left) / slotsOf(data.names.length, ask.hidden).count, layer, NAMES_LEAST);
	const nameRow = Math.max(textHeight(layer, "tablechart-name"), wrap?.tallest ?? 0);
	return { width: ask.width, height: plot + gap + nameRow, line, nameRow, start, end, low: scale.min, high: scale.max, at, left, right, top: end, bottom: start + (ask.footroom ?? 0), ticks, grid, tickText, axis, numbered, atOf, second, across: false, needs: both || cut ? undefined : needs, cut };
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
export const barRowHeight = (data: Data, ask: Ask, layer: Element, tallest: number): number => {
	const bar = textHeight(layer, "tablechart-value") * 1.1;
	const count = data.grouped ? 1 : data.series.length;
	const band = count > 1 && !ask.stacked ? (bar * (count + 0.15 * (count - 1))) / 0.7 : ask.stacked ? bar / (ask.barFill ?? SINGLE) : bar;
	return Math.max(band, textHeight(layer, "tablechart-name") * 1.2, tallest * 1.1);
};

export const sideways = (data: Data, ask: Ask, layer: Element, gutter: number, tallest = 0, aspect = SIDEWAYS_ASPECT): Frame => {
	const line = lineHeight(layer);
	const css = ask.css ?? PLAIN_CSS;
	const rows = data.names.length;
	const natural = Math.max(plotHeightOf(css, ask.width, aspect)[0], rows * barRowHeight(data, ask, layer, tallest));
	const bars = ask.stacked || data.grouped ? 1 : Math.max(data.series.length, 1);
	// Under a ceiling or in a box it fills, bars squeeze down to `MIN_BAR`, after which the ceiling loses so bars stay readable.
	const floor = rows * minBarBand(bars);
	const bottom =
		css.fill !== undefined
			? Math.max(css.fill, floor)
			: css.ceiling !== undefined && natural > css.ceiling
				? Math.max(css.ceiling, floor)
				: natural;
	const height = bottom + (ask.axis ? line * 1.4 : 0);
	const [low, high] = agreedReach(data, ask);
	const format = data.formats[0] ?? { prefix: "", suffix: "", decimals: 0 };
	// A stack of its own, as on a diverging chart, has its numbers inside its parts, and the sums of its sides past its ends only if totals show.
	const sums = !!data.stack && (ask.pick?.stack === "total" || ask.pick?.stack === "all");
	const numberAfter = !data.stack || sums ? Math.max(textWidth(written(high, format), layer, "tablechart-value"), classedWidth(data, !!ask.stacked, layer)) : 0;
	const roomAfter = numberAfter + line;
	const end = ask.width - roomAfter - (ask.outerRoom ?? 0);
	const free = niceScale(low, high, ask.width, line * STEP_ACROSS);
	// A scale of its own is the same on both sides, so its ends hardly change when a series goes off.
	const nice = data.stack ? steadyScale(free, ask.width, line * STEP_ACROSS) : free;
	const tickText = tickTextOf(data, ask.scale && ask.scale.length > 2 ? ask.scale : nice.ticks);
	const sizeOf = (value: number) => textWidth(tickText(value), layer, "tablechart-tick") + TICK_GAP;

	const scaleFor = (start: number): Scale => {
		if (!ask.scale) return freeScale(start);
		const set = setScale(ask.scale, low, high, Math.max(ask.width / (line * STEP_ACROSS), 2));
		return { ...set, ticks: clearTicks(set, end - start, sizeOf) };
	};

	const freeScale = (start: number): Scale =>
		ask.axis || ask.grid ? clearScale(low, high, nice, end - start, sizeOf) : bareScale(low, high, 1);

	// Below zero, a bar has its number before its end, apart from the bar and the names; the plot starts later only as far as that needs.
	const needed = low < 0 && (!data.stack || sums) ? textWidth(written(data.stack ? -low : low, format), layer, "tablechart-value") + 2 * BAR_VALUE_GAP : 0;
	const share = (scale: Scale) => (low - scale.min) / (scale.max - scale.min);
	const startFor = (scale: Scale) => Math.max(gutter, (needed + gutter - share(scale) * end) / (1 - share(scale)));
	const start = startFor(scaleFor(gutter));
	const scale = scaleFor(start);
	const cut = scale.min !== 0 ? null : cutOf(ask, scale.max, low, high);
	const ticks = scale.ticks.filter((value) => outsideCut(cut, value));
	const per = (end - start) / (scale.max - scale.min);
	const at = cut ? cutScale(cut, scale.max, start, end - start, 1) : (value: number) => start + (value - scale.min) * per;
	const grid = ticks;
	return { width: ask.width, height, line, start, end, low: scale.min, high: scale.max, at, left: start, right: end, top: 0, bottom, ticks, grid, tickText, axis: ask.axis, numbered: () => true, atOf: () => at, second: null, across: true, needs: cut ? undefined : { ...reachNeeds(data, ask), plot: bottom, above: 0, below: 0 }, cut };
};
