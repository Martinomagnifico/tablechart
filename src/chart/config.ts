import type { Motion } from "./public-types";

export const LIBRARY_NAME = "tablechart";

/** The parts of `autocontrast`. */
export const AUTOCONTRAST_PARTS = ["bordercolor", "linehalos", "markerhalos", "texthalos", "textcolor"] as const;
export type AutocontrastPart = (typeof AUTOCONTRAST_PARTS)[number];

/** The parts of `checks`: the warnings in the console. */
export const CHECK_PARTS = ["contrast", "similarcolours"] as const;
export type CheckPart = (typeof CHECK_PARTS)[number];
export const SR_CLASS = "tablechart-sr";
export const BADGE_CAPTION_CLASS = "tablechart-caption";
export const SHOWN_CLASS = "is-shown";

// Once a shown chart has finished building: a later change of colour, such as to dark mode, no longer waits for the build.
export const BUILT_CLASS = "is-built";
export const CONTROLS_CLASS = "tablechart-controls";
export const CROP_CLASS = "tablechart-crop";
export const CROPTEXT = "Showing the last {shown} of {rows} rows. The table still contains all rows.";

/** Between an axis and its numbers, in pixels. */
export const AXIS_GAP = 6;

// The plot is drawn in these units and scaled by the viewBox.
export const VIEWBOX_WIDTH = 1000;

/** One item of the chart options menu. */
export type MenuAction = "replay" | "table" | "csv" | "svg" | "plot";

/** Labels for the chart options menu and its actions. */
export interface MenuLabels {
	button: string;
	replay: string;
	showTable: string;
	hideTable: string;
	csv: string;
	svg: string;
	plot: string;
}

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

	/** Animate a chart when it builds: `"grow"` from zero, `"sweep"` in one movement, `"changes"` only on later changes, or `false` never; a figure overrides it with `data-chart-animate`. */
	animate: boolean | Motion;

	/** How far an animated parent is in before its chart builds: 0 when it starts moving, 1 when it is in. An element overrides it with `data-entrance-at`. */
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

	/** How a line or area runs between its values: `straight`, `step` or `smooth`. A figure overrides it with `data-chart-shape`. */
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

	/** Column, line and area charts in a circle: the categories go round, the values go out from the middle. `data-chart-polar` on a figure sets it for one chart. */
	polar: boolean;

	/** Patterns on columns, bars and slices, to tell series apart without colour: `true` for the built-in order, or a list such as `["stripes", "dots"]`. `data-chart-patterns` on a figure or a parent sets it for those charts. */
	patterns: boolean | string[];

	/** What Tablechart adjusts for contrast: `true` all, `false` nothing, or an object such as `{ textcolor: false }`; parts that are not in the object are `true`, the default. A figure overrides it with `data-chart-autocontrast`, also as JSON. */
	autocontrast: boolean | Partial<Record<AutocontrastPart, boolean>>;

	/** The warnings in the console: `true` all, `false` none, or an object such as `{ similarcolours: false }`; parts that are not in the object are `true`. A figure overrides it with `data-chart-checks`, also as JSON. */
	checks: boolean | Partial<Record<CheckPart, boolean>>;

	/** A tooltip with the values of a row that is pointed at or tapped: `"auto"`, the default, only on a chart that does not show all its numbers; `true` always; `false` never. `"crosshair"`, on a line or area chart, shows a line through the row with its values at the side. `"point"` shows only the value under the pointer (a point on a line, a column or a wedge). A figure overrides it with `data-chart-tooltip`. */
	tooltip: boolean | "auto" | "crosshair" | "point";

	/** Where the tooltip goes in the page: an element or a selector, `body` by default. In a scaled element, such as the slides of a presentation, the tooltip has their scale. */
	tooltipparent: HTMLElement | string | null;

	/** With a tooltip or crosshair, a finger that starts to move sideways over the chart drags along the chart, also up and down, and the page does not scroll: `true`, `false`, or an object such as `{ angle: 45, distance: 8 }`. `angle` is the whole angle around horizontal (90 by default: 45° above and below), around upright if negative; and a finger that stays still for `hold` milliseconds gets the drag too (0 for never). A figure overrides it with `data-chart-touchdrag`, also as JSON. */
	touchdrag: boolean | Partial<{ angle: number; distance: number; hold: number }>;

	/** The table under the chart: `"always"`, only in `"print"`, in print when it is not too long (`"auto"`), or `"never"`. A figure overrides it with `data-chart-table`. */
	table: "never" | "auto" | "print" | "always";

	/** With `auto`, the table is printed only up to this many values, rows times value columns; a longer one prints the summary instead. */
	tablelimit: number;

	/** The look of each next line, instead of the 24 default looks; after the last one it starts again. `data-chart-lines` on a figure or a parent, and `data-marker` and `data-line` on a column header, still win. */
	lines: LineStyle[] | null;

	/** The summary of a chart, in a `.chart-summary`: `"always"`, only in `"print"`, in print when the table is not (`"auto"`), or `"never"`, for screen readers only. A figure overrides it with `data-chart-summary`. */
	summary: "never" | "auto" | "print" | "always";

	/** The name of the total that a donut without a total row works out, for screen readers. */
	totallabel: string;

	/** The name of a chart with a tooltip or crosshair for screen readers, where its plot is in the tab order. */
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

	/** With `false`, a chart does not build in view; a script such as a presentation calls `show` and `hide`. */
	watch: boolean;

	/** The attribute for translation keys, for a translation script. `false` turns keys off. */
	langattribute: string | false;

	/** Functions that turn a response in a structure of its own into one that Tablechart reads, by name. A figure picks one with `data-chart-transform`. */
	transforms: Record<string, (data: unknown) => unknown>;

	/** The name of the transform for every figure with `data-chart-src` and no `data-chart-transform`. */
	transform: string | null;

	/** The message in a figure whose data could not load. */
	loaderror: string;

	/** A small top-right menu with table, CSV and (when `useSvg()` was called) SVG download actions: `true`, `false`, or a list such as `["replay", "table", "csv", "svg"]`. A figure overrides it with `data-chart-menu`. */
	menu: boolean | MenuAction[];

	/** Custom text for the chart menu button and its items, for other languages. */
	menulabels: Partial<MenuLabels>;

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
	polar: false,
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
	watch: true,
	langattribute: "data-i18n",
	transforms: {},
	transform: null,
	loaderror: "The data for this chart could not be loaded.",
	menu: false,
	menulabels: {},
};
