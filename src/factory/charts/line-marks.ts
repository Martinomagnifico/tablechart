// The marks of one line, on a line or area chart and over columns alike: its run, a point per row, and the number at a point.
import type { Marker } from "../../js/draw/markers";
import { cssLength } from "../../js/shared/settings";
import type { Point, Run, Text } from "../scene";
import type { Side } from "./line-numbers";
import { textMark } from "./common";
import { anglePlaces } from "./point-angles";
import { neighboursAt } from "./line-shape";
import type { LinePath } from "../place/obstacles";

// Between a point and its number, in pixels, as in the published library.
export const NUMBER_GAP = 7;

// The width of a point without its 2px stroke, in pixels, as in the published library: `--tablechart-marker-size`, as on a scatter chart.
const POINT = "6px";

/** The radius of a point. */
export const radiusOf = (layer: Element): number => {
	const figure = layer.closest("figure");
	return (figure instanceof HTMLElement ? (cssLength(figure, 1, "--tablechart-marker-size", POINT) ?? 6) : 6) / 2;
};

/** How much of a line is shown on a chart that steps: up to the last point before the first that waits; all of it without. */
export const revealOf = (count: number, waits: (row: number) => boolean, flat = false): number | undefined => {
	let reached = -1;
	while (reached < count - 1 && !waits(reached + 1)) reached++;
	if (reached === count - 1) return undefined;
	if (flat) return (reached + 1) / count;
	return count > 1 ? Math.max(reached, 0) / (count - 1) : 0;
};

export interface LineLook {
	series: number;
	xs: number[];
	tops: number[];
	gaps: boolean[];
	smooth: boolean;
	style: string;

	/** A line that is off fades where it is; how much of it is shown, on a chart that steps. */
	stay: boolean;
	reveal?: number;
}

/** The line of a series, with its dashes. */
export const lineOf = (look: LineLook, dash: string, opacity: number): Run => ({
	kind: "run",
	key: `line|${look.series}`,
	class: "tablechart-series",
	row: 0,
	source: { series: look.series },
	xs: look.xs,
	tops: look.tops,
	bottoms: null,
	gaps: look.gaps,
	smooth: look.smooth,
	style: look.style + dash,
	stay: look.stay,
	reveal: look.reveal,
	opacity,
});

/** The point of a row; a marker of `none` is a circle that cannot be seen, so the point still moves with its line. */
export const pointOf = (look: LineLook, row: number, marker: Marker, radius: number, opacity: number): Point => ({
	kind: "point",
	key: `point|${look.series}|${row}`,
	source: { series: look.series, row },
	class: "tablechart-point",
	data: marker.open ? { open: "" } : undefined,
	style: look.style,
	row,
	x: look.xs[row],
	y: look.tops[row],
	shape: marker.shape === "none" ? "circle" : marker.shape,
	open: marker.open,
	size: radius,
	opacity: marker.shape === "none" ? 0 : opacity,
	stay: look.stay,
});

export interface PointNumber {
	text: string;

	/** The sides of its line it can take, the first one first; on each, it goes where the line leaves the most room. */
	sides: Side[];
	gap: number;
	width: number;
	height: number;
	opacity: number;

	/** With a choice, a peak or a dip of its line is placed before the numbers between them. */
	turn?: boolean;

	/** Its line as drawn, which its open angle follows, and the lowest a number may reach: the baseline of an area, or the plot. */
	drawn: LinePath[];
	lowest: number;
}

/** Whether the value of `row` is a peak or a dip: higher or lower than the values on both sides. */
export const turnAt = (values: (number | null)[], row: number): boolean => {
	const [before, value, after] = [values[row - 1], values[row], values[row + 1]];
	if (value === null || before === null || after === null || before === undefined || after === undefined) return false;
	return (value > before && value > after) || (value < before && value < after);
};

/**
 * The number of a point, on the first of its places; the placer can put it on another one. Its open angle is measured to the
 * drawn line as far away as half the number and the gap, where the number would be, so a curve counts as it is drawn.
 */
export const pointNumberOf = (look: LineLook, row: number, number: PointNumber): Text => {
	const [x, top] = [look.xs[row], look.tops[row]];
	const around = neighboursAt(number.drawn, x, number.width / 2 + number.gap);
	const all = anglePlaces({ ...number, ...around, point: [x, top] });
	const places = all.filter((place) => place.y + number.height / 2 <= number.lowest);
	const [y, choice] = [places[0]?.y ?? top, places.length > 1 ? { places, rank: number.turn ? 0.5 : 1 } : {}];
	return { ...textMark(`value|${look.series}|${row}`, row, x, y, number.text, number.opacity), stay: look.stay, anchor: [x, top], source: { series: look.series, row }, ...choice };
};
