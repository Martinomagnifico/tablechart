// The size of the plot, the room for the names and numbers, and the value scale, in pixels.
import type { Ask, Data } from "./data";
import { reachOf } from "./data";

const context = document.createElement("canvas").getContext("2d");

/** How wide a text is in the font of `element`, without putting it on the page. */
export const textWidth = (text: string, element: Element): number => {
	if (!context) return text.length * 8;
	const style = getComputedStyle(element);
	context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	return context.measureText(text).width;
};

export interface Frame {
	width: number;
	height: number;

	/** The height of a line of text. */
	line: number;

	/** From a value to its place along the value axis. */
	at: (value: number) => number;

	/** The lowest value of the scale, where a value rests when it is off. */
	low: number;

	/** Where the value axis starts and ends: the bottom and top of a column chart, the left and right of a bar chart. */
	start: number;
	end: number;
}

// The height of a chart as a share of its width, between these heights.
const ASPECT = 0.5;
const LOWEST = 200;
const HIGHEST = 420;

/** Columns and lines: the values go up, with room above for a number and under the plot for the names. */
export const upright = (data: Data, ask: Ask, layer: Element): Frame => {
	const line = Number.parseFloat(getComputedStyle(layer).fontSize) * 1.3;
	const height = Math.min(Math.max(ask.width * ASPECT, LOWEST), HIGHEST);
	const [low, high] = reachOf(data, ask);
	const [start, end] = [height - line * 1.6, line * 1.4];
	const scale = (start - end) / (high - low || 1);
	return { width: ask.width, height, line, start, end, low, at: (value) => start - (value - low) * scale };
};

/** Bars: the values go to the right, with the names before them and room after them for a number. */
export const sideways = (data: Data, ask: Ask, layer: Element, gutter: number): Frame => {
	const line = Number.parseFloat(getComputedStyle(layer).fontSize) * 1.3;
	const height = data.names.length * line * 2.2;
	const [low, high] = reachOf(data, ask);
	const room = textWidth(String(high), layer) + line;
	const [start, end] = [gutter, ask.width - room];
	const scale = (end - start) / (high - low || 1);
	return { width: ask.width, height, line, start, end, low, at: (value) => start + (value - low) * scale };
};
