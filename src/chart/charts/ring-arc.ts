// The part of a circle that a donut or pie goes round (`--tablechart-circle-angle`), and the track for the rest of a set scale.
import type { Ask } from "../data";
import type { CssSettings } from "../css-settings";
import type { Arc } from "../scene";
import { inkOf } from "./common";

const TURN = 2 * Math.PI;

export interface Bounds {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

export interface RingArc {
	/** Where the ring starts, clockwise from the top, and how far it goes; a part of a circle is centred on the top. */
	offset: number;
	turn: number;
	partial: boolean;

	/** The end of `data-chart-scale`: the whole of the ring, if it is more than the sum of the slices. */
	end?: number;
}

export const ringArcOf = (css: CssSettings, ask: Ask): RingArc => {
	const turn = Math.min(css.circleAngle ?? TURN, TURN);
	const partial = turn < TURN - 1e-6;
	const end = ask.scale && ask.scale.length >= 2 ? ask.scale[ask.scale.length - 1] : undefined;
	return { offset: partial ? -turn / 2 : 0, turn, partial, end: end && end > 0 ? end : undefined };
};

/** What the slices are a share of: the end of the scale, or else their sum. */
export const wholeOf = (arc: RingArc, sum: number): number => Math.max(sum, arc.end ?? 0);

/** The box round a part of a ring with radius 1, from the middle: its ends, the sides it passes, and its inside edge or middle. */
export const unitBounds = ({ offset, turn, partial }: RingArc, inner: number): Bounds => {
	if (!partial) return { left: -1, right: 1, top: -1, bottom: 1 };

	const angles = [offset, offset + turn, ...[-2, -1, 0, 1, 2].map((quarter) => (quarter * Math.PI) / 2).filter((angle) => angle > offset && angle < offset + turn)];
	const xs = angles.flatMap((angle) => [Math.sin(angle), Math.sin(angle) * inner]);
	const ys = angles.flatMap((angle) => [-Math.cos(angle), -Math.cos(angle) * inner]);
	return { left: Math.min(...xs, 0), right: Math.max(...xs, 0), top: Math.min(...ys, 0), bottom: Math.max(...ys, 0) };
};

/** The rest of the ring after the slices, in a faint colour of the first slice or `--tablechart-track-color`; empty, the whole ring. */
export const trackOf = (arc: RingArc, filled: number, ring: { cx: number; cy: number; inner: number; outer: number; gap: number; corner: number; follow: number }): Arc => ({
	kind: "arc",
	key: "track|0",
	class: "tablechart-track",
	style: inkOf(0),
	row: 0,
	opacity: 1,
	...ring,
	start: arc.offset + filled * arc.turn,
	span: (1 - filled) * arc.turn,
});
