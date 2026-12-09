// What a chart shows, as numbers: the names of the rows, the series, and where each value starts and ends, also in a stack.
import type { CssSettings } from "./css-settings";
import type { BreakSpec } from "./annotations/break-specs";
import type { BorderInks } from "./border-inks";
import type { OverInk, Scene } from "./scene";
import type { Needs } from "./group/members";
import type { Pick } from "./values/pick";
import type { Snap } from "./snap";
import { readSeries, readTable } from "./source/read-table";
import { niceStep } from "./scale/axis";
import type { Series } from "./public-types";
import { type Format, formatOf } from "./format";
import { waterfallLevels } from "./charts/waterfall-levels";
import type { Points } from "./readers/points";

export interface Data {
	/** The name of each row in the chart: its short one (`data-short`), if it has one. */
	names: string[];
	series: Series[];

	/** By series, then by row; null where a cell has no number. */
	values: (number | null)[][];

	/** How each series writes its numbers. */
	formats: Format[];

	/** By row, the classes of its `tr`, which its marks get too. */
	classes: string[][];

	/** By row, the translation key of its name, and the attribute keys are in (the `langattribute` option); the series have theirs. */
	keys?: (string | null)[];
	keyAttribute?: string;

	/** By row, whether it always shows its value (`data-value="show"`); not if rows are grouped. */
	pinned?: boolean[];

	/** By row, the text of the column with `data-group`; and whether the series are those groups, with one bar per row. */
	rowGroups?: string[];
	grouped?: boolean;

	/** A donut or pie: the row in the table of each slice and its classes, and its total, or null where the slices that are on add up to it. */
	slices?: { rows: number[]; classes: string[][]; total: { value: number | null; format: Format } };

	/** A waterfall: the series are rising steps, falling steps and totals, with one value per row (`readers/kinds.ts`). */
	waterfall?: boolean;

	/** A scatter chart: the place and size of each row; the series are its groups (`readers/points.ts`). */
	points?: Points;

	/**
	 * A stack of its own around zero, as on a diverging chart (`readers/sides.ts`): where each value starts and ends, and the total
	 * of a row. Its scale is as wide on both sides of zero, and the numbers along it are not negative.
	 */
	stack?: { levels: (data: Data, ask: Ask) => Level[][]; total: (data: Data, row: number, on: number[]) => number };

	/** A drawn type with `series`: the columns after those series, such as a size, which are no series of their own. */
	more?: { names: string[]; values: (number | null)[][]; formats: Format[] };
}

/** What a layout is asked for: which series are off, and the empty scene that a build starts from. */
export interface Ask {
	off: ReadonlySet<number>;

	/** The series that are fainter, as others stand out; on lines and areas, without numbers. */
	muted?: ReadonlySet<number>;

	/** The scene of the whole chart, if series are off or wait: a number keeps its place beside its point from there where it can. */
	whole?: Scene | null;
	stacked: boolean;
	smooth: boolean;

	/** Step lines: flat across each row. */
	flat?: boolean;
	empty: boolean;
	width: number;

	/** `data-chart-names-entrance="in-sequence"`: each name comes in with its row, rather than being there before the build. */
	namesInSequence?: boolean;

	/** The series with `data-chart="line"`: a line over the columns, on the same scale; and whether it and its points have a halo. */
	lines?: ReadonlySet<number>;
	lineHalos?: { line: boolean; point: boolean };

	/** The rows of groups that are off: the other rows close up. */
	hidden?: ReadonlySet<number>;

	/** Values the scale reaches too, such as the set value of a reference line, so its line stays in the chart. */
	reach?: number[];

	/** The scale as it is set (`data-chart-scale`): where it starts and ends, or with three numbers or more, the numbers of the axis. */
	scale?: number[];

	/** The same for the axis across a scatter chart (`data-chart-scale-x`); and whether its markers have their names beside them. */
	scaleX?: number[];
	names?: boolean;

	/** What the charts of a group with one scale agree on: the scale, and the sizes of the plot. */
	agreed?: Needs;

	/** A set scale may start above zero, as on lines side by side. */
	openFoot?: boolean;

	/** Which values are shown, from `data-chart-values`; and whether the rows are in order (`data-chart-ordered`). */
	pick?: Pick;
	ordered?: boolean;

	/** Where a number inside a column goes first, from `--tablechart-value-align`: at its end without, or in the middle in a stack. */
	valueAlign?: "start" | "center" | "end";

	/** The numbers of columns and bars inside them, if they fit, or never inside, also under a line (`data-chart-labels`). */
	labels?: "inside" | "outside";

	/** On a chart that steps, whether a cell still waits for its step; it rests as if it were off. */
	waiting?: (series: number, row: number) => boolean;

	/** Lines and areas rise as a whole (`data-chart-animate="grow"`), at the build and at the step of a series. */
	grows?: boolean;

	/** How thick a ring is, as a share of its radius (the `ringfill` option). */
	ringFill?: number;

	/** The scale fits the values, without zero, as on a line chart side by side. */
	floats: boolean;

	/** The numbers along the value axis (`data-chart-axis`), on the left or the right of an upright chart; null without. */
	axis: "left" | "right" | null;

	/** Gridlines at each number of the axis (`data-chart-grid`). */
	grid: boolean;

	/** A short mark above each name under a line or an area (`data-chart-ticks`, on by default). */
	ticks?: boolean;

	/** Per series, the colour of a number inside its bars, if the chart chooses it. */
	inks?: string[][];

	/** Per series, the colour that tablechart.css gives the numbers inside its parts; a number with another one has it inline. */
	plainInks?: string[];

	/** The same for the numbers of lines over the columns, which move to their colour. */
	overInks?: OverInk[][];

	/** The borders of columns and bars with too little contrast, and the style of a clearer baseline with them. */
	borders?: BorderInks;

	/** Whole pixels of the screen, for the sides of columns and bars. */
	snap?: Snap;

	/** The series with `data-axis="right"`: a value axis of their own, on the right. */
	right?: ReadonlySet<number>;

	/** Names at the ends of the lines, without a legend; per series their colour if it is not that of the line. */
	endNames?: boolean;
	nameInks?: string[];

	/** Room on the right of the plot, such as for the names at the ends of the lines. */
	endRoom?: number;

	/** Room above the plot for a number over its mark, if a chart needs more than a line and a half of text, such as lines. */
	headroom?: number;

	/** No numbers on the marks, so only room for half the top number of the axis above the plot, as on a candlestick. */
	unnumbered?: boolean;

	/** A break in the scale of columns or bars (`data-annotation="axis-break"`). */
	cut?: BreakSpec;

	/** The CSS variables of the figure that change the layout; without, the defaults. */
	css?: CssSettings;

	/** The `aspect` and `barfill` options: the height of a plot as a share of its width, and the share of its row that a bar takes. */
	aspect?: number;
	barFill?: number;

	/** More room past the numbers, above an upright chart or after the bars, such as for a trend arrow or a bracket. */
	outerRoom?: number;

	/** Room above the plot for the notes at its rows (`data-note`). */
	noteRoom?: number;

	/** Room under the baseline, such as for the numbers under the lower of two lines. */
	footroom?: number;

	/** Per series, the id of its pattern, or null; and whether a number inside a patterned part gets an edge in its colour. */
	patterns?: (string | null)[];
	halos?: boolean;
}

export interface Level {
	from: number;
	to: number;
}

/** The translation keys of the names of the rows: a short name has its own, as in the published library. */
const keysOf = (rows: ReturnType<typeof readTable>, langattribute: string | false): { keys?: (string | null)[]; keyAttribute?: string } =>
	langattribute ? { keys: rows.map((row) => (row.key ? (row.short ? `${row.key}-short` : row.key) : null)), keyAttribute: langattribute } : {};

export const readData = (figure: HTMLElement, langattribute: string | false = false): Data => {
	const rows = readTable(figure, langattribute);
	const all = readSeries(figure, rows, langattribute);

	// The column with the groups is no series.
	const column = all.findIndex((one) => one.group);
	const columns = all.flatMap((_one, index) => (index === column ? [] : [index]));
	const series = columns.map((index) => all[index]);
	const values = columns.map((index) => rows.map((row) => (row.cells[index] && !row.cells[index].missing ? row.cells[index].value : null)));
	const formats = columns.map((index) => formatOf(rows.flatMap((row) => (row.cells[index] ? [row.cells[index]] : []))));
	const rowGroups = column < 0 ? undefined : rows.map((row) => row.cells[column]?.raw ?? "");
	return { names: rows.map((row) => row.short ?? row.label), series, values, formats, classes: rows.map((row) => row.classes), rowGroups, pinned: rows.map((row) => row.pinned), ...keysOf(rows, langattribute) };
};

/**
 * Where each value starts and ends, by series and row. A value that is off, or not built yet, rests on what is under it: in a
 * stack on the series under it, else on `floor`, the bottom of the scale.
 */
export const levelsOf = (data: Data, ask: Ask, floor: number | ((series: number) => number) = 0): Level[][] => {
	if (data.waterfall) return waterfallLevels(data, ask, typeof floor === "number" ? floor : floor(0));
	if (data.stack) return data.stack.levels(data, ask);
	// A stack goes up from zero with the values above it, and down with the values below it.
	const above = data.names.map(() => 0);
	const below = data.names.map(() => 0);

	return data.values.map((row, series) =>
		row.map((value, index) => {
			// A line over the columns is no part of them.
			const rests = ask.empty || ask.off.has(series) || !!ask.waiting?.(series, index) || !!ask.lines?.has(series);
			const base = typeof floor === "number" ? floor : floor(series);

			if (!ask.stacked) return { from: base, to: rests || value === null ? base : value };

			const side = (value ?? 0) < 0 ? below : above;
			const from = side[index];
			side[index] += rests ? 0 : (value ?? 0);
			return { from, to: side[index] };
		})
	);
};

/** Whether every cell of a row still waits for its step. */
export const rowWaits = (ask: Ask, count: number, row: number): boolean => {
	const waiting = ask.waiting;
	return !!waiting && Array.from({ length: count }, (_one, series) => waiting(series, row)).every(Boolean);
};

/** The opacity of the name of a row: there before the build, or in sequence with its row, also at each step. */
export const nameOpacity = (ask: Ask, count: number, row: number): number =>
	ask.namesInSequence && (ask.empty || rowWaits(ask, count, row)) ? 0 : 1;

// About this many steps of a nice size cover a scale that floats.
const STEPS = 4;

/** The lowest and highest value the scale reaches: of the series that are on, and of the stacks they make, from zero unless it floats. */
export const reachOf = (data: Data, ask: Ask): [number, number] => {
	// The scale comes from all values, so it stays the same at each step.
	const levels = levelsOf(data, { ...ask, empty: false, waiting: undefined });
	// A scale that floats fits the values there are; an empty cell is not a zero.
	const on = levels.flatMap((level, series) => (ask.off.has(series) ? [] : ask.floats ? level.filter((_level, row) => data.values[series][row] !== null) : level));
	const overLines = [...(ask.lines ?? [])].filter((series) => !ask.off.has(series)).flatMap((series) => data.values[series].filter((value): value is number => value !== null));
	const ends = [...on.flatMap(({ from, to }) => (ask.floats ? [to] : [from, to])), ...overLines, ...(ask.reach ?? [])];
	// A reduce, not Math.min(...ends): a long table has more values than a call can take.
	const [low, high] = [ends.reduce((lowest, end) => Math.min(lowest, end), Infinity), ends.reduce((highest, end) => Math.max(highest, end), -Infinity)];
	const far = Math.max(Math.abs(low), Math.abs(high));
	if (data.stack) return [-far, far];
	if (!ask.floats) return [Math.min(0, low), Math.max(0, high)];

	// From a nice step under the lowest value, so the lowest line does not lie on the bottom; not below zero if no value is.
	const step = niceStep(high - low || Math.abs(high) || 1, STEPS);
	const foot = Math.floor(low / step - 0.5) * step;
	return [low >= 0 ? Math.max(0, foot) : foot, high];
};
