// A CSS ease as a function, so the JavaScript driver eases as the CSS driver and the published library do.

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

/** The four numbers of a CSS ease, as for an SVG `<animate>`; null for `linear`. Anything unknown eases in and out. */
export const pointsOf = (css: string): number[] | null => {
	if (css.trim() === "linear") return null;
	const numbers = /^cubic-bezier\(([^)]+)\)$/.exec(css.trim())?.[1].split(",").map(Number);
	return numbers?.length === 4 && numbers.every(Number.isFinite) ? numbers : (NAMED[css.trim()] ?? NAMED["ease-in-out"]);
};

/** `linear`, a named ease or `cubic-bezier(…)`; anything else eases in and out. */
export const easingOf = (css: string): ((time: number) => number) => {
	const found = known.get(css);
	if (found) return found;

	const points = pointsOf(css);
	const easing = points ? curve(points[0], points[1], points[2], points[3]) : (time: number) => time;
	known.set(css, easing);
	return easing;
};
