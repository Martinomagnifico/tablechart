/** `--i` staggers a mark of the data; `--after` lands an annotation after the data. */
/** The last piece of a sequence slows to a stop; it starts at the even speed of the pieces before it, so there is no jump. */
export const STOP = "cubic-bezier(0.3, 0.3, 0.6, 1)";

/**
 * Where a donut slice is in a sweep round the ring, in shares of the ring: at one speed, and the last slice slows to a stop.
 * `run` is the share of the neighbouring slices that sweep as one, less than 1 on a step.
 */
export const sweepTiming = (from: number, share: number, run = 1) => {
	if (!share || from + share < run - 1e-4) return { start: from, span: share, easing: "linear" };

	// The last slice gets extra time to slow down, up to its own share: it starts at the even speed and ends at rest.
	const extra = Math.min(share, 0.1);
	const slope = (share + extra) / share / 3;
	return { start: from, span: share + extra, easing: `cubic-bezier(0.33, ${slope.toFixed(3)}, 0.67, 1)` };
};

export const timing = (name: "--i" | "--after", slot: number): string => `${name}:${slot}`;
