// How long moves take, as in the published library: the animation variables of the animation playground.
import { cssVar } from "./shared/settings";

export interface Settings {
	/** `--tablechart-animation-element-duration`, `-max` and `-min`, in milliseconds, already divided by `-speed`. */
	element: number;
	most: number;
	least: number;

	/** `--tablechart-animation-stagger`: the next element starts this share of the element time later. */
	ratio: number;

	/** `--tablechart-animation-waterfall-factor`: the stagger of a waterfall is this many times that of other charts. */
	waterfall?: number;

	/** `--tablechart-animation-speed`, which also sets the longest fade. */
	speed: number;

	/** `--tablechart-animation-ease`, for the build. */
	ease: string;
}

export interface BuildTime {
	duration: number;

	/** Between the starts of two rows, in milliseconds. */
	stagger: number;
}

/** A time such as `0.4s` or `400ms`, in milliseconds. */
export const milliseconds = (text: string, fallback: number): number => {
	const value = Number.parseFloat(text);
	if (!Number.isFinite(value)) return fallback;
	return text.trim().endsWith("ms") ? value : value * 1000;
};

/** The settings of a chart, from the variables on its figure or around it. */
export const settingsOf = (figure: HTMLElement): Settings => {
	const style = getComputedStyle(figure);
	const read = (name: string) => cssVar(style, name);
	const speed = Number.parseFloat(read("--tablechart-animation-speed")) || 1;
	const ratio = Number.parseFloat(read("--tablechart-animation-stagger"));
	const waterfall = Number.parseFloat(read("--tablechart-animation-waterfall-factor"));

	return {
		element: milliseconds(read("--tablechart-animation-element-duration"), 400) / speed,
		most: milliseconds(read("--tablechart-animation-max"), 2000) / speed,
		least: milliseconds(read("--tablechart-animation-min"), 500) / speed,
		ratio: Number.isFinite(ratio) ? ratio : 0.25,
		waterfall: Number.isFinite(waterfall) ? waterfall : undefined,
		speed,
		ease: read("--tablechart-animation-ease") || "ease-in-out",
	};
};

/**
 * The build of `count` rows one after the other: each takes the element time, longer if the chart would end before the minimum,
 * and their starts move closer together above the maximum.
 */
export const staggeredTime = (settings: Settings, count: number): BuildTime => {
	const { element, most, least, ratio } = settings;
	const steps = Math.max(count - 1, 0);
	const duration = Math.min(Math.max(element, least / (1 + steps * ratio)), most);
	const stagger = steps ? Math.min(ratio * duration, Math.max(0, (most - duration) / steps)) : 0;
	return { duration, stagger };
};

/** The build of a line or area that rises as a whole: 1.6 element times, so the numbers can still fade in under the maximum. */
export const risingTime = (settings: Settings): BuildTime => {
	const { element, most, speed } = settings;
	const fade = Math.min(element, most / 4, 600 / speed);
	return { duration: Math.min(element * 1.6, most - fade), stagger: 0 };
};

export interface SweepTime extends BuildTime {
	/** How long a point or number takes to fade in as the line reaches it. */
	fade: number;
}

/** A line or area that sweeps in from the left: all lines together, in the time of a line that grows, whatever the number of rows. */
export const sweepTime = (settings: Settings, count: number): SweepTime => {
	const { duration } = risingTime(settings);
	const across = Math.max(duration, settings.least);
	return { duration: across, stagger: across / Math.max(count - 1, 1), fade: fadeOf(settings, settings.element) };
};

/** A line that steps forward: an element time per row that arrives, as a step back takes, and many rows no longer than the build. */
export const stepSweepTime = (settings: Settings, count: number): SweepTime => {
	const { element } = settings;
	const across = sweepTime(settings, count).duration;
	return { duration: element, stagger: Math.min(element, across / Math.max(count, 1)), fade: fadeOf(settings, element) };
};

/** How long a point or number takes to fade in: never more than a quarter of the maximum, or 0.6s. */
const fadeOf = (settings: Settings, duration: number): number => Math.min(duration, settings.most / 4, 600 / settings.speed);
