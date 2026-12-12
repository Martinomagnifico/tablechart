// The frame of a scatter chart, as published: a scale across and a scale up, each a little past the values or as set, with
// room for the titles and the numbers of the axes on the left and at the foot, and fewer numbers where two would touch.
import { decimalsIn, PLAIN_CSS, plotHeightOf, scaleOf, textHeight, textSize, textWidth, thin, written } from "../kit";
import type { Ask, Data } from "../data";
import type { Scale } from "../scale/axis";

// The height of the chart as a share of its width, as published.
const ASPECT = 0.62;

// Between the numbers of an axis and the axis, and between those numbers and the title, in pixels.
export const AXIS_GAP = 6;

export interface Axis {
	at: (value: number) => number;
	ticks: number[];
	text: (value: number) => string;
}

export interface ScatterFrame {
	width: number;
	height: number;
	left: number;
	right: number;
	top: number;
	bottom: number;
	x: Axis;
	y: Axis;
}

/** How the numbers of an axis are written: as its column writes them, with the decimals its steps need. */
const textOf = (ticks: number[], format: Data["formats"][number]) => {
	const decimals = ticks.reduce((most, value) => Math.max(most, decimalsIn(String(value))), 0);
	return (value: number) => written(value, format, decimals);
};

/** The values of a column that have a place: rows with both numbers. */
const placedValues = (data: Data, values: (number | null)[]): number[] => {
	const points = data.points;
	if (!points) return [];
	const out: number[] = [];
	const { x, y } = points;
	for (let row = 0; row < values.length; row++) {
		const value = values[row];
		if (value !== null && x[row] !== null && y[row] !== null) out.push(value);
	}
	return out;
};

export const scatterFrame = (data: Data, ask: Ask, layer: Element): ScatterFrame | null => {
	const points = data.points;
	if (!points) return null;

	const width = ask.width;
	const [height, shaped] = plotHeightOf(ask.css ?? PLAIN_CSS, width, ASPECT);
	const font = textSize(layer, "tablechart-tick") || 16;
	const [acrossValues, upValues] = [
		[...placedValues(data, points.x), ...(ask.reachX ?? [])],
		[...placedValues(data, points.y), ...(ask.reach ?? [])],
	];
	const across = scaleOf(acrossValues.length ? acrossValues : [0, 1], Math.max(width / (font * 9), 4), ask.scaleX ?? null);
	const up = scaleOf(upValues.length ? upValues : [0, 1], Math.max(shaped / (font * 4), 4), ask.scale ?? null);

	// Measured with every number of the scales, before some are left out, as published.
	const [xText, yText] = [textOf(across.ticks, points.formats.x), textOf(up.ticks, points.formats.y)];
	const tickWidth = (value: number, text: (value: number) => string) => textWidth(text(value), layer, "tablechart-tick");
	const tickHeight = textHeight(layer, "tablechart-tick");
	const title = textHeight(layer, "tablechart-axis-title");
	const [titleX, titleY] = [points.titles.x ? title : 0, points.titles.y ? title : 0];
	const widest = (scale: Scale, text: (value: number) => string) => scale.ticks.reduce((most, value) => Math.max(most, tickWidth(value, text)), 0);

	const left = titleY + widest(up, yText) + 2 * AXIS_GAP;
	const top = tickHeight / 2;
	const right = width - Math.max(widest(across, xText) / 2, ask.endRoom ?? 0);
	const bottom = height - titleX - tickHeight - 2 * AXIS_GAP;

	const atX = (value: number) => left + ((value - across.min) / (across.max - across.min || 1)) * (right - left);
	const atY = (value: number) => bottom - ((value - up.min) / (up.max - up.min || 1)) * (bottom - top);

	// Fewer numbers where two would touch.
	const apartAcross = (before: number, after: number) => atX(after) - atX(before) > (tickWidth(after, xText) + tickWidth(before, xText)) / 2 + AXIS_GAP;
	const apartUp = (below: number, above: number) => atY(below) - atY(above) > tickHeight + AXIS_GAP / 2;
	const xTicks = thin(across, (ticks) => ticks.every((value, index) => !index || apartAcross(ticks[index - 1], value))).ticks;
	const yTicks = thin(up, (ticks) => ticks.every((value, index) => !index || apartUp(ticks[index - 1], value))).ticks;

	return { width, height, left, right, top, bottom, x: { at: atX, ticks: xTicks, text: xText }, y: { at: atY, ticks: yTicks, text: yText } };
};
