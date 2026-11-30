// A path that moves where a browser cannot move one in CSS (Safari): an SVG `<animate>` from where it is to where it goes. The
// points on a line move the same way there, so they turn round with their line when a quick click reverses a move.
const SVG = "http://www.w3.org/2000/svg";

// The ease of both drivers, as the curve of an `<animate>`.
const SPLINE = "0.33 1 0.68 1";

const easeOut = (share: number): number => 1 - (1 - share) ** 3;

const NUMBER = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

/** A path (or a number) between two of the same commands, with each number `share` of the way; else the one it nears. */
export const pathBetween = (from: string, to: string, share: number): string => {
	const starts = from.match(NUMBER) ?? [];
	if (from.replace(NUMBER, "#") !== to.replace(NUMBER, "#")) return share < 0.5 ? from : to;
	let index = 0;
	return to.replace(NUMBER, (end) => String(Math.round((Number(starts[index]) + (Number(end) - Number(starts[index++])) * share) * 100) / 100));
};

interface Running {
	from: string;
	to: string;
	start: number;
	duration: number;
	animation: SVGAnimateElement;
}

// The moves of each element, by attribute.
const running = new WeakMap<Element, Map<string, Running>>();

/** Where an attribute of `element` is now: on its way, or as it was written. */
const valueNow = (element: Element, name: string): string => {
	const move = running.get(element)?.get(name);
	if (!move) return element.getAttribute(name) ?? "";
	const share = Math.min(Math.max((performance.now() - move.start) / move.duration, 0), 1);
	return pathBetween(move.from, move.to, easeOut(share));
};

/** Moves attribute `name` of `element` to `value` in `duration` milliseconds after `delay`, from where it is now; without a duration, at once. */
export const animateValue = (element: Element, name: string, value: string, duration: number, delay: number): void => {
	const moves = running.get(element) ?? new Map<string, Running>();
	running.set(element, moves);
	const from = valueNow(element, name);
	moves.get(name)?.animation.remove();
	moves.delete(name);
	element.setAttribute(name, value);
	if (!duration || !from || from === value) return;

	// The written value is the start until the delay is over; the animation holds the end once it is done.
	element.setAttribute(name, from);
	const animation = document.createElementNS(SVG, "animate") as SVGAnimateElement;
	const attributes = { attributeName: name, values: `${from};${value}`, dur: `${duration}ms`, begin: "indefinite", fill: "freeze", calcMode: "spline", keyTimes: "0;1", keySplines: SPLINE };
	for (const [key, text] of Object.entries(attributes)) animation.setAttribute(key, text);
	element.append(animation);
	animation.beginElementAt(delay / 1000);
	moves.set(name, { from, to: value, start: performance.now() + delay, duration, animation });
};
