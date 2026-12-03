// Two value axes: the series with `data-axis="right"` have a scale of their own, with zero and every number at the same height as on the left.
import { alignScales, steadyScales } from "../js/scale/align";
import { niceStep, type Scale } from "../js/scale/axis";
import { type Ask, type Data, reachOf } from "./data";
import { clearTicks, scaleOf, setScale } from "./scale";

/** Whether a series has its numbers on the right axis. */
export const onRight = (ask: Ask, series: number): boolean => ask.right?.has(series) ?? false;

/** The series of one side that are on. */
export const seriesOn = (data: Data, ask: Ask, right: boolean): number[] =>
	data.series.flatMap((_one, series) => (onRight(ask, series) === right && !ask.off.has(series) ? [series] : []));

/** The ask of one side: the series of the other side count as off. */
export const askOf = (data: Data, ask: Ask, right: boolean): Ask => ({
	...ask,
	off: new Set(data.series.flatMap((_one, series) => (ask.off.has(series) || onRight(ask, series) !== right ? [series] : []))),
});

/** The values of `series` that are in the table. */
export const valuesOf = (data: Data, series: number[]): number[] =>
	series.flatMap((one) => data.values[one].flatMap((value) => (value === null ? [] : [value])));

/** Only the numbers on the side of zero where the series of an axis have values: no rainfall below zero. Gridlines stay. */
export const numberedFor = (values: number[]): ((value: number) => boolean) => {
	const below = values.some((value) => value < 0);
	const above = values.some((value) => value > 0) || !below;
	return (value) => (value >= 0 || below) && (value <= 0 || above);
};

export interface BothScales {
	left: Scale;
	right: Scale;

	/** The numbers of each axis that are shown: where those of the left would touch, both show fewer, at the same heights. */
	leftTicks: number[];
	rightTicks: number[];
}

/** Both scales, with about `count` steps over `length` pixels; `size` is how much room a number of the left takes. */
export const bothScales = (data: Data, ask: Ask, count: number, length: number, size: (value: number) => number): BothScales => {
	const [low, high] = reachOf(data, askOf(data, ask, false));
	const leftFor = (steps: number) => scaleOf(low, high, niceStep(high - low || Math.abs(high) || 1, steps));
	const rightValues = valuesOf(data, seriesOn(data, ask, true));
	const { left, right, aligned } = ask.scale ? alignScales(setScale(ask.scale, low, high, count), rightValues) : steadyScales(leftFor, rightValues, count);
	const leftTicks = clearTicks(left, length, size);
	const rightTicks = aligned ? right.ticks.filter((_value, index) => leftTicks.includes(left.ticks[index])) : clearTicks(right, length, size);
	return { left, right, leftTicks, rightTicks };
};
