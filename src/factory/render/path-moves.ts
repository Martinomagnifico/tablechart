// A path that moves where a browser cannot move one in CSS (Safari): written on each frame, from where it is to where it goes, on
// the clock of the CSS transitions. The points on a line move the same way there, so they stay on it.
import { easingOf } from "../engine/ease";

// The ease of a toggle in both drivers, 1 - (1 - t)³, as a CSS curve.
const EASE_OUT = "cubic-bezier(0.33, 1, 0.68, 1)";

const NUMBER = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

/** A path (or a number) between two of the same commands, with each number `share` of the way; else the one it nears. */
export const pathBetween = (from: string, to: string, share: number): string => {
	const starts = from.match(NUMBER) ?? [];
	if (from.replace(NUMBER, "#") !== to.replace(NUMBER, "#")) return share < 0.5 ? from : to;
	let index = 0;
	return to.replace(NUMBER, (end) => String(Math.round((Number(starts[index]) + (Number(end) - Number(starts[index++])) * share) * 100) / 100));
};

interface Running {
	/** Writes the element at a share of its way. */
	write: (share: number) => void;
	duration: number;
	delay: number;
	ease: (time: number) => number;

	/** When it began, on the clock of the transitions; null until its first frame. */
	start: number | null;
}

// The moves of each element, by attribute.
const running = new Map<Element, Map<string, Running>>();
let frame = 0;

/** When the CSS transitions of a plot began, which is as they were written; `now` if there are none. */
const beganAt = (plot: Element | null, now: number): number => {
	const starts = (plot?.getAnimations({ subtree: true }) ?? []).map(({ startTime }) => (typeof startTime === "number" ? startTime : now));
	return starts.length ? Math.min(Math.max(...starts), now) : now;
};

const step = () => {
	const now = Number(document.timeline.currentTime);
	const began = new Map<Element | null, number>();

	const start = (element: Element): number => {
		const plot = element.closest(".tablechart-plot");
		if (!began.has(plot)) began.set(plot, beganAt(plot, now));
		return began.get(plot) as number;
	};

	for (const [element, moves] of running) {
		for (const [name, move] of moves) {
			move.start ??= start(element);
			const share = Math.min(Math.max((now - move.start - move.delay) / move.duration, 0), 1);
			move.write(share < 1 ? move.ease(share) : 1);
			if (share === 1) moves.delete(name);
		}
		if (!moves.size || !element.isConnected) running.delete(element);
	}

	frame = running.size ? requestAnimationFrame(step) : 0;
};

/** Ends every move of `element`, where it is now. */
export const stopMoves = (element: Element): void => {
	running.delete(element);
};

/** Moves `name` of `element` by `write`, in `duration` milliseconds after `delay`; without a duration, at once. */
export const moveBy = (element: Element, name: string, write: (share: number) => void, duration: number, delay: number, curve = EASE_OUT): void => {
	const moves = running.get(element) ?? new Map<string, Running>();
	moves.delete(name);
	write(duration ? 0 : 1);
	if (!duration) return;
	moves.set(name, { write, duration, delay, ease: easingOf(curve), start: null });
	running.set(element, moves);
	frame ||= requestAnimationFrame(step);
};

/** Moves attribute `name` of `element` to `value` in `duration` milliseconds after `delay`, from where it is now; without a duration, at once. */
export const moveValue = (element: Element, name: string, value: string, duration: number, delay: number, curve = EASE_OUT): void => {
	const from = element.getAttribute(name);
	const write = (share: number) => element.setAttribute(name, share < 1 && from ? pathBetween(from, value, share) : value);
	moveBy(element, name, write, from && from !== value ? duration : 0, delay, curve);
};
