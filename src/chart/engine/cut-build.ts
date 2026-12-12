// A cut of a break at a build: its hole is there as its bar starts, and its edges fade in smoothly as the bar reaches the cut.
import type { Box, Mark, Segment } from "../scene";
import { timeAt } from "./ease";

// The edges of a cut fade in over this share of their bar's build time, easing gently into place.
const EDGES_FADE = 0.55;
const EDGES_EASE = "ease-out";

/** The moving edge of `bar` that crosses `middle` along the value axis, from `fromBar` to `bar`. */
const crossingEdge = (middle: number, bar: Box, fromBar: Box | undefined, across: boolean): [number, number] => {
	if (fromBar) {
		const edges: [number, number][] = across
			? [[fromBar.x + fromBar.width, bar.x + bar.width], [fromBar.x, bar.x]]
			: [[fromBar.y, bar.y], [fromBar.y + fromBar.height, bar.y + bar.height]];
		const crossed = edges.find(([from, to]) => from !== to && (middle - from) * (middle - to) <= 0);
		if (crossed) return crossed;
	}

	return across ? [bar.x, bar.x + bar.width] : [bar.y + bar.height, bar.y];
};

/** The spatial share `[0, 1]` at which the growing bar reaches the near edge of the cut. */
const crossingProgress = (cut: Segment, bar: Box, fromBar: Box | undefined, across: boolean): number => {
	const middle = across ? (cut.x1 + cut.x2) / 2 : (cut.y1 + cut.y2) / 2;
	const [startEdge, endEdge] = crossingEdge(middle, bar, fromBar, across);
	if (endEdge === startEdge) return 1;

	const entry = middle - Math.sign(endEdge - startEdge) * ((cut.cut?.gap ?? 0) / 2);
	return Math.min(Math.max((entry - startEdge) / (endEdge - startEdge), 0), 1);
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** The timing of a cut's edges: starting right as `bar` reaches the break, fading smoothly with `ease-out`. */
export const cutTiming = (
	cut: Segment,
	bar: Box,
	fromBar: Box | undefined,
	across: boolean,
	fallbackEase = "ease-in-out",
): Pick<Mark, "delay" | "length" | "ease"> => {
	const span = bar.length ?? 1;
	const reached = timeAt(bar.ease ?? fallbackEase, crossingProgress(cut, bar, fromBar, across));
	return { delay: (bar.delay ?? 0) + span * reached, length: span * EDGES_FADE, ease: EDGES_EASE };
};

/** The mark with its time in the build, if it is part of a cut through a column that starts at `start` and takes `span`. */
export const cutInBuild = (
	mark: Mark,
	start: number,
	span: number,
	bar?: Box,
	fromBar?: Box,
	across = false,
	ease = "ease-in-out",
): Mark | null => {
	// The mask that has the holes is there at once, or what it masks would not show.
	if (mark.key === "break|all") return { ...mark, delay: 0, length: 1e-6 };
	if (mark.key.startsWith("break-band|")) return { ...mark, delay: start, length: 1e-6 };
	if (mark.key.startsWith("break|") && mark.kind === "segment") {
		if (bar) return { ...mark, ...cutTiming(mark, { ...bar, delay: bar.delay ?? start, length: bar.length ?? span }, fromBar, across, ease) };
		return { ...mark, delay: start + span, length: span * EDGES_FADE, ease: EDGES_EASE };
	}
	return null;
};
