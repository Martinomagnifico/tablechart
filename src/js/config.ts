import type { Motion } from "./types";

export const LIBRARY_NAME = "tablechart";

// The stylesheet uses these names only, so a renamed `selector` keeps its styling.
export const PLOT_CLASS = "tablechart-plot";
export const CATEGORIES_CLASS = "tablechart-categories";
export const VALUE_CLASS = "tablechart-value";
export const VALUES_CLASS = "tablechart-values";
export const BAR_CLASS = "tablechart-bar";
export const PIECE_CLASS = "tablechart-piece";
export const RULE_CLASS = "tablechart-rule";
export const CONNECTOR_CLASS = "tablechart-connector";
export const LINE_CLASS = "tablechart-line";
export const REFERENCE_CLASS = "tablechart-reference";
export const QUADRANT_CLASS = "tablechart-quadrant";
export const HEAD_CLASS = "tablechart-head";
export const BADGE_CLASS = "tablechart-badge";
export const BADGE_CAPTION_CLASS = "tablechart-caption";
export const SLICE_CLASS = "tablechart-slice";
export const DIVIDE_CLASS = "tablechart-divide";
export const SERIES_CLASS = "tablechart-series";
export const AREA_CLASS = "tablechart-area";
export const AREA_FILL_CLASS = "tablechart-area-fill";
export const FADE_STOP_CLASS = "tablechart-area-stop";
export const NAME_CLASS = "tablechart-name";
export const LEGEND_CLASS = "tablechart-legend";
export const POINT_CLASS = "tablechart-point";
export const COLLAPSE_CLASS = "tablechart-collapse";
export const HALO_CLASS = "tablechart-halo";

/** The parts of `autocontrast`. */
export const AUTOCONTRAST_PARTS = ["bordercolor", "linehalos", "markerhalos", "texthalos", "textcolor"] as const;
export type AutocontrastPart = (typeof AUTOCONTRAST_PARTS)[number];

/** The parts of `checks`: the warnings in the console. */
export const CHECK_PARTS = ["contrast", "similarcolours"] as const;
export type CheckPart = (typeof CHECK_PARTS)[number];
export const HOLE_CLASS = "tablechart-hole";
export const CENTRE_CLASS = "tablechart-centre";
export const LEADER_CLASS = "tablechart-leader";
export const BREAK_CLASS = "tablechart-break";
export const PLACED_CLASS = "is-placed";
export const SR_CLASS = "tablechart-sr";
export const MINUS_CLASS = "tablechart-minus";
export const SHOWN_CLASS = "is-shown";
export const PRINTING_CLASS = "is-printing";

// For a moment, while a chart is shown or hidden at once: no transitions, so it lands at its end.
export const AT_ONCE_CLASS = "is-at-once";

// Once a shown chart has finished building: a later change of colour, such as to dark mode, no longer waits for the build.
export const BUILT_CLASS = "is-built";

// A chart in a sequence that has not had its turn: the whole figure waits hidden.
export const QUEUED_CLASS = "tablechart-queued";
export const CONTROLS_CLASS = "tablechart-controls";
export const AXIS_CLASS = "tablechart-axis";
export const CROP_CLASS = "tablechart-crop";
export const CROPTEXT = "Showing the last {shown} of {rows} rows. The table still contains all rows.";

/** Between an axis and its numbers, in pixels. */
export const AXIS_GAP = 6;
export const TICK_CLASS = "tablechart-tick";
export const GRID_CLASS = "tablechart-grid";

// The plot is drawn in these units and scaled by the viewBox.
export const VIEWBOX_WIDTH = 1000;

// The empty space where a broken scale jumps, in viewBox units: 1.3% of the width. `--tablechart-break-gap` sets another.
export const BREAK_GAP = 13;

/** One item of the `lines` option. */
export interface LineStyle {
	marker?: "circle" | "square" | "diamond" | "none";
	open?: boolean;
	line?: "dashed" | "dotted" | "dash-dot" | "solid";
}

export interface Config {
	/** Which elements Tablechart turns into charts. */
	selector: string;

	/** Height of the plot as a share of its width. */
	aspect: number;

	/** Share of a band that a bar fills. */
	barfill: number;

	/** Share of a donut's radius that the ring itself takes. */
	ringfill: number;

	/** Locale for numbers. Unset, the document's language is used and followed when it changes. */
	locale?: string;

	/** Animate a chart when it builds. `"grow"` grows each element from zero, `"sweep"` reveals the chart in one movement; a figure overrides it with `data-chart-animate`, also with `"false"`. */
	animate: boolean | Motion;

	/** How far an animated parent is in before its chart builds: 0 when it starts moving, 1 when it is in. A figure overrides it with `data-chart-entrance`. */
	entrance: number;

	/** When the names of the rows come: `"together"`, there before the build, or `"in-sequence"`, each with its row. A figure overrides it with `data-chart-names-entrance`. */
	namesEntrance: "together" | "in-sequence";

	/** Where a column's number goes: on the bar, or inside it. A figure overrides it with `data-chart-labels`. */
	labels: "outside" | "inside";

	/**
	 * Which values a line or area chart shows: `"auto"`, all if they fit and else the first, last, highest and lowest; `"all"`;
	 * `"none"`; or a set, such as `"first last"`. `"auto last"` shows all if they fit, and else the last. On a stacked column, bar or diverging
	 * chart: `"auto"`, `"parts"`, `"total"`, `"all"` or `"none"`. A figure overrides it with `data-chart-values`.
	 */
	values: string;

	/** A tick above each name under a line or area chart, at the place of its row. A figure overrides it with `data-chart-ticks`. */
	ticks: boolean;

	/** How a line or area runs between points: `straight`, `step` or `smooth`. A figure overrides it with `data-chart-shape`. */
	shape: "straight" | "step" | "smooth";

	/** Names of several lines in a legend instead of at the end of each line; `"toggle"` also lets a click turn a series off and on. A figure overrides it with `data-chart-legend`. */
	legend: boolean | "toggle";

	/** Where the legend goes: `below` the chart, at the `top`, or `inside` the plot, in a corner that is free, else below. A figure overrides it with `data-chart-legend-place`. */
	legendPlace: "below" | "top" | "inside";

	/** Numbers along the value axis of a column, bar, line, area or waterfall chart; `"right"` puts them on the right of an upright chart. A figure overrides it with `data-chart-axis`. */
	axis: boolean | "right";

	/** Gridlines across the plot at each number of the axis. A figure overrides it with `data-chart-grid`. */
	grid: boolean;

	/** The name of each marker beside it, on a scatter chart. A figure overrides it with `data-chart-names`. */
	names: boolean;

	/** Patterns on columns, bars and slices, to tell series apart without colour: `true` for the built-in order, or a list such as `["stripes", "dots"]`. `data-chart-patterns` on a figure or a parent sets it for those charts. */
	patterns: boolean | string[];

	/** What Tablechart adjusts for contrast: `true` all, `false` nothing, or an object such as `{ textcolor: false }`; parts that are not in the object are `true`, the default. A figure overrides it with `data-chart-autocontrast`, also as JSON. */
	autocontrast: boolean | Partial<Record<AutocontrastPart, boolean>>;

	/** The warnings in the console: `true` all, `false` none, or an object such as `{ similarcolours: false }`; parts that are not in the object are `true`. A figure overrides it with `data-chart-checks`, also as JSON. */
	checks: boolean | Partial<Record<CheckPart, boolean>>;

	/** A tooltip with the values of a row that is pointed at or tapped: `"auto"`, the default, only on a chart that does not show all its numbers; `true` always; `false` never. `"crosshair"`, on a line or area chart, shows a line through the row with its values at the side. A figure overrides it with `data-chart-tooltip`. */
	tooltip: boolean | "auto" | "crosshair";

	/** Where the tooltip goes in the page: an element or a selector, `body` by default. In a scaled element, such as the slides of a presentation, the tooltip has their scale. */
	tooltipparent: HTMLElement | string | null;

	/** With a tooltip or crosshair, a finger that starts to move sideways over the chart drags along the chart, also up and down, and the page does not scroll: `true`, `false`, or an object such as `{ angle: 45, distance: 8 }`. In the factory, `angle` is the whole angle around horizontal (120 by default: 60° above and below), around upright if negative; and a finger that stays still for `hold` milliseconds gets the drag too (0 for never). A figure overrides it with `data-chart-touchdrag`, also as JSON. */
	touchdrag: boolean | Partial<{ angle: number; distance: number; hold: number }>;

	/** The table under the chart: `"always"`, only in `"print"`, in print when numbers are left out (`"auto"`), or `"never"`. A figure overrides it with `data-chart-table`. */
	table: "never" | "auto" | "print" | "always";

	/** With `auto`, the table is printed only up to this many values, rows times value columns; a longer one prints the summary instead. */
	tablelimit: number;

	/** The look of each next line, instead of the 24 default looks; after the last one it starts again. `data-chart-lines` on a figure or a parent, and `data-marker` and `data-line` on a column header, still win. */
	lines: LineStyle[] | null;

	/** The summary of a chart, in a `.chart-summary`: `"always"`, only in `"print"`, in print when the table is not (`"auto"`), or `"never"`, for screen readers only. A figure overrides it with `data-chart-summary`. */
	summary: "never" | "auto" | "print" | "always";

	/** The name of the total that a donut without a total row works out, for screen readers. */
	totallabel: string;

	/** The name of a chart with a tooltip or crosshair for screen readers, in the factory, where its plot is in the tab order. */
	keyslabel: string;

	/** The line under a chart whose first rows are cropped, with `{shown}` and `{rows}`: one text, or a text per chart type and `default` for the others. */
	croptext: string | Record<string, string>;

	/** Previous and Next buttons under a chart that steps (`data-fragment`). `false` leaves them out, for buttons of your own. */
	controls: boolean;

	/** The text of the Previous button. */
	previouslabel: string;

	/** The text of the Next button. */
	nextlabel: string;

	/** Read by screen readers after the text of each button, so they know it only changes the chart. */
	stephint: string;

	/** How much of a chart must be in view before it builds, from 0 to 1. */
	threshold: number;

	/** Build again each time a chart scrolls back into view, not only the first time. */
	replay: boolean;

	/** The attribute for translation keys, for a translation script. `false` turns keys off. */
	langattribute: string | false;

	/** Functions that turn a response in a structure of its own into one that Tablechart reads, by name. A figure picks one with `data-chart-transform`. */
	transforms: Record<string, (data: unknown) => unknown>;

	/** The name of the transform for every figure with `data-chart-src` and no `data-chart-transform`. */
	transform: string | null;

	/** The message in a figure whose data could not load. */
	loaderror: string;

	/** Show messages in the console for whoever is working on the page. */
	debug?: boolean;
}

export const defaultConfig: Config = {
	selector: "[data-chart]",
	aspect: 0.38,
	barfill: 0.58,
	ringfill: 0.42,
	animate: true,
	entrance: 0.5,
	namesEntrance: "together",
	labels: "outside",
	values: "auto",
	ticks: true,
	shape: "straight",
	legend: false,
	legendPlace: "below",
	axis: false,
	grid: false,
	names: true,
	autocontrast: true,
	checks: true,
	patterns: false,
	tooltip: "auto",
	tooltipparent: null,
	touchdrag: true,
	table: "never",
	tablelimit: 15,
	lines: null,
	summary: "auto",
	totallabel: "Total",
	keyslabel: "Chart. The arrow keys show the values of each row; the table has all values.",
	croptext: CROPTEXT,
	controls: true,
	previouslabel: "Previous",
	nextlabel: "Next",
	stephint: "step of the chart",
	threshold: 0.5,
	replay: false,
	langattribute: "data-i18n",
	transforms: {},
	transform: null,
	loaderror: "The data for this chart could not be loaded.",
};
