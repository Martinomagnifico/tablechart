// A CSS ease as a function, so the driver eases as the published library does.

const curve = (x1: number, y1: number, x2: number, y2: number) => {
	const along = (share: number, first: number, second: number) => 3 * (1 - share) ** 2 * share * first + 3 * (1 - share) * share ** 2 * second + share ** 3;

	// The share of the curve at time `time`, found by halving: twenty steps are closer than a pixel.
	return (time: number): number => {
		let [low, high] = [0, 1];

		for (let step = 0; step < 20; step++) {
			const middle = (low + high) / 2;
			if (along(middle, x1, x2) < time) low = middle;
			else high = middle;
		}

		return along((low + high) / 2, y1, y2);
	};
};

const NAMED: Record<string, [number, number, number, number]> = {
	ease: [0.25, 0.1, 0.25, 1],
	"ease-in": [0.42, 0, 1, 1],
	"ease-out": [0, 0, 0.58, 1],
	"ease-in-out": [0.42, 0, 0.58, 1],
};

const known = new Map<string, (time: number) => number>();

/** The four numbers of a CSS ease; null for `linear`. Anything unknown eases in and out. */
export const pointsOf = (css: string): number[] | null => {
	if (css.trim() === "linear") return null;
	const numbers = /^cubic-bezier\(([^)]+)\)$/.exec(css.trim())?.[1].split(",").map(Number);
	return numbers?.length === 4 && numbers.every(Number.isFinite) ? numbers : (NAMED[css.trim()] ?? NAMED["ease-in-out"]);
};

/** The stops of a `linear(…)` curve, each a value at a time; a stop without a time is spread evenly between those around it. */
const stopsOf = (css: string): [number, number][] | null => {
	const inside = /^linear\((.+)\)$/.exec(css.trim())?.[1];
	if (!inside) return null;
	const stops: [number, number | null][] = [];

	for (const part of inside.split(",")) {
		const [value, ...times] = part.trim().split(/\s+/).map((word) => Number.parseFloat(word));
		if (!Number.isFinite(value)) return null;
		if (!times.length) stops.push([value, null]);
		for (const time of times) stops.push([value, time / 100]);
	}

	if (stops.length < 2) return null;
	stops[0][1] ??= 0;
	stops[stops.length - 1][1] ??= 1;

	for (let index = 1; index < stops.length; index++) {
		if (stops[index][1] !== null) continue;
		const next = stops.findIndex((stop, after) => after > index && stop[1] !== null);
		const [from, to] = [stops[index - 1][1] ?? 0, stops[next][1] ?? 1];
		stops[index][1] = from + (to - from) / (next - index + 1);
	}

	return stops.map(([value, time]) => [value, time ?? 0]);
};

/** A `linear(…)` curve: straight from stop to stop. */
const piecewise = (stops: [number, number][]) => (time: number): number => {
	const after = stops.findIndex(([, at]) => at >= time);
	if (after <= 0) return after === 0 ? stops[0][0] : stops[stops.length - 1][0];
	const [[fromValue, fromTime], [toValue, toTime]] = [stops[after - 1], stops[after]];
	return toTime === fromTime ? toValue : fromValue + ((toValue - fromValue) * (time - fromTime)) / (toTime - fromTime);
};

/** `linear`, `linear(…)`, a named ease or `cubic-bezier(…)`; anything else eases in and out. */
export const easingOf = (css: string): ((time: number) => number) => {
	const found = known.get(css);
	if (found) return found;

	const stops = stopsOf(css);
	const points = pointsOf(css);
	const easing = stops ? piecewise(stops) : points ? curve(points[0], points[1], points[2], points[3]) : (time: number) => time;
	known.set(css, easing);
	return easing;
};

/** The time in `[0, 1]` when `css` reaches `progress`, found by halving. */
export const timeAt = (css: string, progress: number): number => {
	if (progress <= 0) return 0;
	if (progress >= 1) return 1;
	const ease = easingOf(css);
	let [low, high] = [0, 1];

	for (let step = 0; step < 12; step++) {
		const middle = (low + high) / 2;
		if (ease(middle) < progress) low = middle;
		else high = middle;
	}

	return (low + high) / 2;
};
