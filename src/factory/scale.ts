// The value scale: from a number of the axis to a number of the axis, with fewer numbers where two would touch.
import { niceStep, type Scale, ticksOf } from "../js/scale/axis";

// Twelve significant digits, so 0.1 + 0.2 is 0.3 on an axis.
const tidy = (value: number): number => Number(value.toPrecision(12));

/** From `low` to `high`, widened to whole steps of `step`. */
export const scaleOf = (low: number, high: number, step: number): Scale => {
	const min = tidy(Math.floor(low / step + 1e-9) * step);
	const max = Math.max(tidy(Math.ceil(high / step - 1e-9) * step), tidy(min + step));
	return { min, max, step, ticks: ticksOf(min, max, step) };
};

/** From `low` to `high`, widened to whole steps, with about one step per `spacing` pixels of `length`. */
export const niceScale = (low: number, high: number, length: number, spacing: number): Scale =>
	scaleOf(low, high, niceStep(high - low || Math.abs(high) || 1, Math.max(length / spacing, 2)));

/**
 * A scale as it is set: two numbers are where it starts and ends, three or more are the numbers of the axis. A value past its ends
 * makes it longer, so every mark shows whole; the numbers stay as asked.
 */
export const setScale = (asked: number[], low: number, high: number, count: number): Scale => {
	const [first, last] = [asked[0], asked[asked.length - 1]];
	const step = asked.length > 2 ? 0 : niceStep(last - first || Math.abs(last) || 1, count);
	return { min: Math.min(first, low), max: Math.max(last, high), step, ticks: step ? ticksOf(first, last, step) : asked };
};

/** The next step of 1, 2 or 5 times a power of ten: after 20 comes 50, not only the multiples of 20. */
const nextStep = (step: number): number => {
	const power = 10 ** Math.floor(Math.log10(step) + 1e-9);
	const leading = Math.round(step / power);
	return tidy((leading === 1 ? 2 : leading === 2 ? 5 : 10) * power);
};

/** The numbers of the axis that are clear of each other: `size` is how much room a number takes along the axis. */
export const clearTicks = (scale: Scale, length: number, size: (value: number) => number): number[] => {
	// The numbers of the author stay as they are.
	if (!scale.step) return scale.ticks;
	const apart = (first: number, second: number) => ((second - first) / (scale.max - scale.min)) * length >= (size(first) + size(second)) / 2;
	let { step, ticks } = scale;

	while (ticks.length > 2 && !ticks.every((value, index) => !index || apart(ticks[index - 1], value))) {
		step = nextStep(step);
		ticks = ticksOf(scale.ticks[0] ?? scale.min, scale.ticks[scale.ticks.length - 1] ?? scale.max, step);
	}

	return ticks;
};

/** A scale whose numbers are clear of each other, and that ends on them: with fewer numbers, it is widened to whole steps of those. */
export const clearScale = (low: number, high: number, scale: Scale, length: number, size: (value: number) => number): Scale => {
	let current = scale;

	for (;;) {
		const ticks = clearTicks(current, length, size);
		const step = ticks.length > 1 ? tidy(ticks[1] - ticks[0]) : current.step;
		if (step <= current.step) return { ...current, ticks };
		current = scaleOf(low, high, step);
	}
};

/** The step from the ends of the scale, if they are whole steps of it: so a toggle that keeps the ends keeps the numbers. */
export const steadyScale = (scale: Scale, length: number, spacing: number): Scale => {
	const step = niceStep(scale.max - scale.min, Math.max(length / spacing, 2));
	const whole = (value: number) => Math.abs(value / step - Math.round(value / step)) < 1e-9;
	return step > scale.step && whole(scale.min) && whole(scale.max) ? { ...scale, step, ticks: ticksOf(scale.min, scale.max, step) } : scale;
};
