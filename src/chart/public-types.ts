// The table as read: its cells, rows and series.

/** How a line or an area runs from one point to the next. */
export type Shape = "straight" | "step" | "smooth";

/** How a chart builds: each element grows from zero, the chart is revealed in one movement, or only later changes animate. */
export type Motion = "grow" | "sweep" | "changes";

export interface Cell {
	raw: string;

	/** As written, so its decimal places survive. Empty when the cell holds no number. */
	number: string;

	/** Text around the number, such as `%` or a footnote `*`, kept either side of the formatted number. */
	prefix: string;
	suffix: string;

	/** No number, such as "n/a": no mark, and the label says what the cell says. Counts as zero. */
	missing: boolean;
	value: number;

	/** Missing only because its series is turned off in a legend: it keeps its place in a stack, for the next toggle. */
	off?: boolean;
}

export interface Row extends Cell {
	label: string;

	/** `data-short` on the row's header: the name under the chart, where room is short. The table and the summary have `label`. */
	short: string | null;

	/** `data-value="show"` on the row: its value is always shown on a line. */
	pinned: boolean;

	/** The text of its cell in a column with `data-note`, such as "Share issue", and its translation key. */
	note: string | null;
	noteKey: string | null;
	key: string | null;
	cells: Cell[];

	/** Copied to everything drawn for the row, so one class styles all of it. */
	classes: string[];
	isTotal: boolean;

	/** A total row with `{total}`: the sum of the rows that are shown, rather than a number of its own. */
	sums?: boolean;

	/** The stagger counts from here. */
	slot: number;

	/** Its group is turned off in a legend with toggles: the chart leaves it out, the table keeps it. */
	off?: boolean;

	/** On a bar or column chart with a column with `data-group`: the group of the row, which sets the colour of its bar. */
	group?: string;

	/** Its place in the table, also when rows of a group that is off leave the chart. */
	index?: number;
}

export interface Series {
	name: string;
	key: string | null;

	/** `data-kind="focus"`, or bold in Markdown: the others are shown fainter. */
	focus: boolean;

	/** `data-marker` on the header, such as `square` or `diamond open`. */
	marker: string | null;
	line: "dashed" | "dotted" | "dash-dot" | null;

	/** `data-pattern` on the header, such as `stripes` or `url(leaf.svg)`. */
	pattern: string | null;

	/** `data-group` on the header: the cells name a group, such as "Predefined". */
	group: boolean;

	/** `data-chart="line"` on the header, in a chart that takes it: a line over the other marks. */
	chart: "line" | null;

	/** `data-axis="right"` on the header: the series has the value axis on the right, with a scale of its own. */
	axis: "left" | "right";

	/** `data-side` on the header, for a type that places series by side, such as a diverging chart. */
	side: "left" | "middle" | "right";

	/** Turned off in a legend with toggles: its cells count as missing, and it has no marks or numbers. */
	off?: boolean;
}

export interface Segment extends Row {
	from: number;
	to: number;
	kind: "bar" | "up" | "down" | "total";
}
