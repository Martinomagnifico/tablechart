// The CSS variables of a figure that change its layout, read once into the Ask, so a scene does not read the page.
import { ceilingOf } from "./shared/ceiling";
import { cornerOf, cssLength, cssVar, heightRange } from "./shared/settings";
import { fillOf } from "./fit-box";

export interface CssSettings {
	/** The share of the width that the plot is high (`--_room`), if a layout sets one. */
	room?: number;

	/** The least and most height of the plot: `--tablechart-height`, `-min-height`, `-max-height` and the box it fits in. */
	heights: [number, number];

	/** The most height set in CSS (`--tablechart-height` in pixels or `--tablechart-max-height`), without the box it fits in. */
	ownMost?: number;

	/** The height of the plot in a box that it fills, or the ceiling of a box it fits in. */
	fill?: number;
	ceiling?: number;

	/** The widest a name before the bars may be (`--tablechart-name-max`): a share of the width, or pixels. */
	nameMax: { share: number } | { pixels: number };

	/** Between the plot and the names (`--tablechart-name-gap`), and the mark at a name (`--tablechart-tick-length`), if set. */
	nameGap?: number;
	tickLength?: number;

	/** Half of `--tablechart-marker-size`. */
	pointRadius: number;

	/** The thickest a column or bar may be (`--tablechart-bar-max`). */
	barMax: number;

	/** The gap between two parts of a stack (`--tablechart-stack-gap`). */
	stackGap: number;

	/** The corner of a column or bar (`--tablechart-bar-radius`, else `--tablechart-corner-radius`). */
	barRadius: number;

	/** The corners of a step of a waterfall that is not on the baseline (`--tablechart-waterfall-radius`, else the corner of a column). */
	waterfallRadius?: number;

	/** Between a legend inside the plot and the edges of the chart (`--tablechart-legend-inset`). */
	legendInset: number;

	/** The gap between slices, for a ring 500px wide (`--tablechart-slice-gap`), and their corners (`--tablechart-slice-radius`). */
	sliceGap: number;
	sliceRadius: number;

	/** The corners where a slice starts and where it ends (`--tablechart-slice-radius-start` and `-end`), if set. */
	sliceRadiusStart?: number;
	sliceRadiusEnd?: number;

	/** The most share of its room that the circle of a pie or donut takes (`--tablechart-circle-size`); 1 is all of it. */
	circleSize?: number;

	/** How far round the ring of a pie or donut goes (`--tablechart-circle-angle`), in radians, centred on the top. */
	circleAngle?: number;

	/** The gridlines of a polar chart (`--tablechart-polar-grid`): circles, or polygons through the spokes; without, polygons for lines and circles for columns. */
	polarGrid?: "circle" | "polygon";

	/** The share of its angle that the wedges of a category fill on a polar column chart (`--tablechart-polar-fill`); 1 leaves no gap. */
	polarFill?: number;

	/** The width of a line (`--tablechart-series-width`), for the outer edge of wedges that touch. */
	seriesWidth?: number;

	/** On a scatter chart: half of `--tablechart-marker-size`, of `--tablechart-bubble-min` and `-max`, and the ease of a marker. */
	scatter: { radius: number; least: number; most: number; ease: string };
}

/** The settings without a page, such as in the tests: the defaults of tablechart.css. */
export const PLAIN_CSS: CssSettings = { heights: [200, Number.POSITIVE_INFINITY], nameMax: { share: 0.4 }, pointRadius: 3, barMax: 60, stackGap: 1, barRadius: 0, legendInset: 8, sliceGap: 4, sliceRadius: 0, scatter: { radius: 5, least: 3, most: 12, ease: "" } };

const polarGridOf = (figure: HTMLElement): CssSettings["polarGrid"] => {
	const asked = cssVar(figure, "--tablechart-polar-grid");
	return asked === "circle" || asked === "polygon" ? asked : undefined;
};

const polarFillOf = (figure: HTMLElement): number | undefined => {
	const asked = Number.parseFloat(cssVar(figure, "--tablechart-polar-fill"));
	return asked > 0 ? Math.min(asked, 1) : undefined;
};

const circleSizeOf = (figure: HTMLElement): number | undefined => {
	const asked = Number.parseFloat(cssVar(figure, "--tablechart-circle-size"));
	return asked > 0 ? Math.min(asked, 1) : undefined;
};

// In degrees, with or without `deg`.
const circleAngleOf = (figure: HTMLElement): number | undefined => {
	const asked = Number.parseFloat(cssVar(figure, "--tablechart-circle-angle"));
	return asked > 0 && asked < 360 ? (asked * Math.PI) / 180 : undefined;
};

// A length only if its variable is set, so another one stays the fallback.
const ownLength = (figure: HTMLElement, name: string): number | undefined => (cssVar(figure, name) ? (cssLength(figure, 1, name, "0px") ?? 0) : undefined);

const nameMaxOf = (figure: HTMLElement): CssSettings["nameMax"] => {
	const asked = cssVar(figure, "--tablechart-name-max");
	if (/^\d+(\.\d+)?%$/.test(asked)) return { share: Number.parseFloat(asked) / 100 };
	const pixels = asked ? cssLength(figure, 1, "--tablechart-name-max", "40%") : null;
	return pixels === null ? PLAIN_CSS.nameMax : { pixels };
};

// A number without a unit, as in the published library; 0 for no gaps.
const sliceGapOf = (figure: HTMLElement): number => {
	const asked = cssVar(figure, "--tablechart-slice-gap");
	return asked ? Number.parseFloat(asked) || 0 : PLAIN_CSS.sliceGap;
};

/** The markers of a scatter chart, as published: 10px, and bubbles from 1.2 times as small (6px) up to 24px. */
const scatterSizes = (figure: HTMLElement): CssSettings["scatter"] => {
	const radius = (cssLength(figure, 1, "--tablechart-marker-size", "10px") ?? 10) / 2;
	const least = (cssLength(figure, 1, "--tablechart-bubble-min", "") ?? radius * 1.2) / 2;
	const most = (cssLength(figure, 1, "--tablechart-bubble-max", "24px") ?? 24) / 2;
	const ease = cssVar(figure, "--tablechart-animation-marker-ease");
	return { radius, least, most, ease };
};

// A `--tablechart-height` in percent is a share of the width, as published.
const shareOf = (figure: HTMLElement): number | undefined => {
	const match = cssVar(figure, "--tablechart-height").match(/^(\d+(?:\.\d+)?)%$/);
	return match ? Number(match[1]) / 100 : undefined;
};

export const cssSettingsOf = (figure: HTMLElement): CssSettings => ({
	room: shareOf(figure) ?? (Number.parseFloat(cssVar(figure, "--_room")) || undefined),
	heights: shareOf(figure) === undefined ? heightRange(figure, 1) : [0, Number.POSITIVE_INFINITY],
	ownMost: shareOf(figure) === undefined ? (cssLength(figure, 1, "--tablechart-height", "none") ?? cssLength(figure, 1, "--tablechart-max-height", "none") ?? undefined) : undefined,
	fill: fillOf(figure),
	ceiling: ceilingOf(figure),
	nameMax: nameMaxOf(figure),
	nameGap: cssLength(figure, 1, "--tablechart-name-gap", "") ?? undefined,
	tickLength: cssLength(figure, 1, "--tablechart-tick-length", "") ?? undefined,
	pointRadius: (cssLength(figure, 1, "--tablechart-marker-size", "6px") ?? 6) / 2,
	barMax: cssLength(figure, 1, "--tablechart-bar-max", "60px") || Number.POSITIVE_INFINITY,
	stackGap: cssLength(figure, 1, "--tablechart-stack-gap", "1px") || 0,
	barRadius: cornerOf(figure, 1, "--tablechart-bar-radius"),
	waterfallRadius: cssVar(figure, "--tablechart-waterfall-radius") ? (cssLength(figure, 1, "--tablechart-waterfall-radius", "") ?? 0) : undefined,
	legendInset: cssLength(figure, 1, "--tablechart-legend-inset", "8px") ?? 8,
	sliceGap: sliceGapOf(figure),
	polarGrid: polarGridOf(figure),
	polarFill: polarFillOf(figure),
	seriesWidth: cssLength(figure, 1, "--tablechart-series-width", "2px") ?? 2,
	sliceRadius: cornerOf(figure, 1, "--tablechart-slice-radius"),
	sliceRadiusStart: ownLength(figure, "--tablechart-slice-radius-start"),
	sliceRadiusEnd: ownLength(figure, "--tablechart-slice-radius-end"),
	circleSize: circleSizeOf(figure),
	circleAngle: circleAngleOf(figure),
	scatter: scatterSizes(figure),
});
