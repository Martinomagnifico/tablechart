// A scale with a break: from the lowest value to the highest at full scale, and the part between `data-from` and `data-to` squeezed.
import { LIBRARY_NAME } from "../js/config";
import { along, type Squeeze, squeezeOf } from "../js/scale/scale";
import type { Ask } from "./data";

/** The squeeze of a scale, and the empty space where it is cut, in pixels. */
export interface ScaleCut {
	squeeze: Squeeze;
	gap: number;
}

// Without `--tablechart-break-gap`, the empty space of the cut is this share of the width, as in the published library, and at least this many pixels.
const GAP_SHARE = 0.013;
const LEAST_GAP = 8;

const warned = new Set<string>();

/** The cut of a scale that runs from zero to `max`, if the chart asks for one that fits; else a warning in the console says why. */
export const cutOf = (ask: Ask, max: number, low: number, high: number): ScaleCut | null => {
	const spec = ask.cut;
	if (!spec || (spec.from === null && spec.to === null)) return null;

	const { squeeze, problems } = squeezeOf({ from: spec.from, to: spec.to, size: spec.size, ceiling: max, extent: high, depth: low, breakable: true, segments: [] });

	for (const problem of problems) {
		if (warned.has(problem)) continue;
		warned.add(problem);
		console.warn(`[${LIBRARY_NAME}] ${problem}`);
	}

	const set = spec.gap;
	const gap = set ? ("share" in set ? ask.width * set.share : set.pixels) : Math.max(ask.width * GAP_SHARE, LEAST_GAP);
	return squeeze && { squeeze, gap };
};

/** From a value to its place, `length` long from `start`, the way `towards` says: -1 up the chart, 1 to the right. */
export const cutScale = ({ squeeze, gap }: ScaleCut, max: number, start: number, length: number, towards: number): ((value: number) => number) =>
	(value) => start + towards * along(value, max, length, squeeze, gap);

/** Whether a number of the axis or a gridline is outside the squeezed part. */
export const outsideCut = (cut: ScaleCut | null, value: number): boolean => !cut || value <= cut.squeeze.lo || value >= cut.squeeze.hi;
