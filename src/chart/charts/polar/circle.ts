// The circle of a polar chart: its middle and radius, the angle of each category, and the radius of each value.
import { type Ask, type Data, reachOf } from "../../data";
import { PLAIN_CSS } from "../../css-settings";
import { plotHeightOf } from "../../frame";
import { written } from "../../format";
import { textHeight, textWidth } from "../../measure";
import { niceStep, ticksOf } from "../../scale/axis";
import { decimalsIn } from "../../shared/format";

export const TURN = 2 * Math.PI;

// The height of the plot as a share of its width, so a circle and its names fit.
const ASPECT = 0.8;

// Between the circle and the names around it, in pixels.
export const NAME_GAP = 8;

// About one number of the scale per this many lines of text along the radius.
const LINES_PER_STEP = 2.2;

export interface Circle {
	width: number;
	height: number;
	cx: number;
	cy: number;
	radius: number;

	/** The angle of each category in radians, clockwise from the top, and the angle each one has. */
	angles: number[];
	band: number;

	/** The values of the scale from zero, and the radius of a value: the area grows with the value on a column chart. */
	ticks: number[];
	radiusOf: (value: number) => number;
	tickText: (value: number) => string;
}

/** The height of the plot: as wide as it is high where a most height is set, else a share of the width. */
const heightOf = (ask: Ask): number => {
	const css = ask.css ?? PLAIN_CSS;
	const [least, most] = css.heights;
	const [shared] = plotHeightOf(css, ask.width, ASPECT);
	return css.fill === undefined && css.ownMost !== undefined ? Math.min(Math.max(Math.min(ask.width, css.ownMost), least), most) : shared;
};

/** The numbers of the scale from zero up to a nice number at or above the highest value, or as `data-chart-scale` sets them. */
const scaleOf = (data: Data, ask: Ask, radius: number, line: number): number[] => {
	if (ask.scale && ask.scale.length > 2) return ask.scale.filter((value) => value >= 0);
	const high = Math.max(ask.scale?.[1] ?? reachOf(data, { ...ask, floats: false })[1], 0) || 1;
	const step = niceStep(high, Math.max(1, Math.floor(radius / (line * LINES_PER_STEP))));
	return ticksOf(0, Math.ceil(high / step - 1e-9) * step, step);
};

export const circleOf = (data: Data, ask: Ask, layer: Element, area: boolean): Circle => {
	const [width, height] = [ask.width, heightOf(ask)];
	const nameHeight = textHeight(layer, "tablechart-name");
	const widest = data.names.reduce((most, name) => Math.max(most, textWidth(name, layer, "tablechart-name")), 0);
	const radius = Math.max(10, Math.min(width / 2 - widest - NAME_GAP, height / 2 - nameHeight - NAME_GAP));
	const ticks = scaleOf(data, ask, radius, textHeight(layer, "tablechart-tick"));
	const top = ticks[ticks.length - 1] || 1;
	const share = (value: number) => Math.min(Math.max(value / top, 0), 1);
	const format = data.formats[0] ?? { prefix: "", suffix: "", decimals: 0 };
	const decimals = ticks.reduce((most, value) => Math.max(most, decimalsIn(String(value))), 0);
	const band = TURN / Math.max(data.names.length, 1);

	return {
		width,
		height,
		cx: width / 2,
		cy: height / 2,
		radius,
		angles: data.names.map((_name, row) => row * band),
		band,
		ticks,
		radiusOf: (value) => radius * (area ? Math.sqrt(share(value)) : share(value)),
		tickText: (value) => written(value, format, decimals),
	};
};

/** The place at `radius` from the middle at `angle`. */
export const placeAt = (circle: Circle, angle: number, radius: number): [number, number] => [circle.cx + Math.sin(angle) * radius, circle.cy - Math.cos(angle) * radius];
