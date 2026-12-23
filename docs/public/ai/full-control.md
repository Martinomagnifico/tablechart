# Tablechart: full control

For Tablechart 2.0.9. This file is for an AI tool that writes a full scene chart type, with `scene()` instead of `draw()`.

**This part of the API can change in a minor version.** A type made with it fits the version above. If each category has its own shapes on one value scale from zero, `draw()` is the stable way: https://martinomagnifico.github.io/tablechart/ai/your-own-type.md

## When it is needed

`draw()` fits charts where each category has its own shapes along one value scale from zero (upright or horizontal), without shapes connecting across categories. A chart needs `scene(data, ask, layer)` when shapes connect from one category to the next (lines, areas), when it needs two axes (scatter), a scale without zero (candlestick), or another geometry (donut, pie). Unlike `draw()`, your `scene()` function returns every shape itself, including any scale, axes, gridlines and category names (by calling optional helpers in `Tablechart.kit`, or writing your own). Tablechart still handles transitions between scenes, colours, legend, tooltips, keyboard and print automatically. The built-in types all work this way.

## How it works

Tablechart calls `scene(data, ask, layer)` for every state of the chart, and gets back a `Scene`: every shape of the chart, with its place in pixels.

- `data` is the table as numbers: names, series, values by series and row, and formats.
- `ask` is the state: `ask.empty` at the start of a build, `ask.off` for series that are toggled off, `ask.waiting(series, row)` for a value that waits for its step, `ask.width` for the width.
- `layer` is an element of the chart, for measuring text with `kit.textWidth` and `kit.textHeight`.

Between two scenes, Tablechart moves each shape from its place in the first to its place in the second. A shape with the same `key` in both scenes moves. A shape in only one of them fades in or out.

## Rules

- **Keys.** Each shape has a `key` that is unique in the scene and stays the same in every state, such as `point|${series}|${row}`.
- **The start of a build.** With `ask.empty`, a shape has `opacity: 0` and the place it grows from, such as zero. It is the same shape, with the same key, as in the whole chart.
- **Colours.** A shape of a series has `source: { series, row }`. Tablechart sets `data-series` from it, and the CSS gives the colour. `style` stays `""` for colours. The class says what the shape is, such as `tablechart-point` or `tablechart-bar`, so the CSS variables for that part apply.
- **Text.** A number or a name is a `Text` shape. Its width comes from `kit.textWidth(text, layer, className)`, so it has room.
- **A value axis.** `kit.upright(data, ask, layer)` gives a `Frame`: the scale, `frame.at(value)` and the edges of the plot. `kit.rowsAndAxes(frame, data, ask, layer, { across: false, band, gutter: 0 })` gives the axis, gridlines, names and the shapes under them.
- **What the scene tells.** `plot` is the box of the shapes (for a legend inside the chart). `value` is the scale (for reference lines and the crosshair; set `atY` too on a two-axis chart such as scatter). `needs` is the room the chart needs (for charts side by side in a group).
- **Settings.** Next to `scene`, a type has `build` (`"rows"` or `"sweep"`), and can have the other settings of `ChartType` below.

## An example

Dots: a circle per value, on a value axis with the names under it. With a script tag, the kit is `Tablechart.kit`; with the package, `import { kit } from "@martinomagnifico/tablechart"`.

```js
const { upright, rowsAndAxes } = Tablechart.kit;

Tablechart.addType("dots", {
  build: "rows",
  scene: (data, ask, layer) => {
    const frame = upright(data, ask, layer);
    const band = (frame.right - frame.left) / Math.max(data.names.length, 1);
    const dots = data.values.flatMap((values, series) =>
      values.map((value, row) => {
        const hidden = value === null || ask.empty || ask.off.has(series) || !!ask.waiting?.(series, row);
        return {
          kind: "point",
          key: `point|${series}|${row}`,
          class: "tablechart-point",
          style: "",
          row,
          source: { series, row },
          opacity: hidden ? 0 : 1,
          x: frame.left + (row + 0.5) * band,
          y: frame.at(hidden ? 0 : value),
          shape: "circle",
          open: false,
          size: 8,
        };
      }),
    );
    const { axes, names, rowMarks } = rowsAndAxes(frame, data, ask, layer, { across: false, band, gutter: 0 });
    return {
      width: frame.width,
      height: frame.height,
      marks: [...axes.under, ...rowMarks, ...dots, ...axes.over, ...axes.texts, ...names],
      plot: { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom },
      needs: frame.needs,
      value: { atOf: frame.atOf, across: false, low: frame.low, cut: frame.cut },
    };
  },
});
```

The order of `marks` is the order on the screen: the first is at the back.

## The built-in types

The source of the built-in types shows every part in use:

- Candlestick, a shape per row with a scale for the prices: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/charts/candlestick.ts
- Scatter, two value axes and a place per row: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/charts/scatter.ts
- Donut and pie: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/charts/ring.ts
- How the additional types are added: https://github.com/martinomagnifico/tablechart/blob/main/src/chart/additional-types.ts

## A chart type

```ts
// src/chart/types/registry.ts
export interface ChartType {
	/** The scene of one state of the chart; `layer` is where text is measured. */
	scene: (data: Data, ask: Ask, layer: Element) => Scene;

	/** How it builds: its marks one row after the other, or swept in from the left, as lines. */
	build: "rows" | "sweep";

	/** Boxes along a value axis: borders where the contrast is too low, whole pixels, patterns and the checks of bars. */
	boxes?: "column" | "bar";

	/** The rows go down, as on a bar chart, without boxes of its own. */
	across?: boolean;

	/** Lines: a look per series, names at the ends without a legend, and a line (or, for an area, a square) in the legend. */
	lines?: "line" | "area";

	/** A series with `data-chart="line"` on its header is a line over the marks, on the same scale. */
	mixes?: boolean;

	/** A series with `data-axis="right"` has a value axis of its own. */
	twoAxes?: boolean;

	/** Each row is a slice, which the chart treats as a series of one value, as on a donut or pie. */
	slices?: boolean;

	/** Each row is a rising step, a falling step or a total, each kind with its colour and pattern, as on a waterfall; no legend. */
	kinds?: boolean;

	/** Always stacked, as a diverging chart. */
	stacked?: boolean;

	/** The scale fits the values without zero, the numbers along the value axis are on unless turned off, and there is no legend, as on a candlestick. */
	floats?: boolean;
	axis?: boolean;
	legend?: false;

	/** The least width of a row in pixels: rows that do not fit are cropped from the start, with a line under the chart. */
	minBand?: number;

	/** Its own reading of the table, after the plain one, such as the place and size of each row of a scatter chart. */
	read?: (figure: HTMLElement, data: Data) => Data;

	/** The sample of a series in the legend and the tooltip, if not a square or a line, such as a marker alone. */
	sample?: (series: number) => Sample;

	/** An entry at the end of the legend that is no series, such as the size of a bubble; with it, a chart of one series gets a legend too. */
	legendMore?: (data: Data) => HTMLElement | null;

	/** Its own rows for a tooltip, such as the markers of a scatter chart: the row at a place, the box of each row, and what shows; each part has a default. */
	pointing?: {
		rowAt?: (scene: Scene, x: number, y: number) => number | null;

		/** Per row, the box the tooltip goes above (or beside, if there is no room), in pixels of the plot. */
		areas?: (scene: Scene) => Map<number, Area>;
		tip?: (data: Data, row: number, ask: { off: ReadonlySet<number>; title: (row: number) => string; keyOf: (series: number) => TipKey | undefined; scene?: Scene }) => TipRow | null;

		/** Whether the scene leaves something out that the tooltip shows, such as a name without room. */
		leavesOut?: (scene: Scene) => boolean;

		/** The arrow keys go through the rows in the order of the table, as round a circle. */
		inOrder?: boolean;

		/** The tooltip goes at the marker or wedge nearest the pointer, never under the pointer, and its series is in bold, as on a radar chart. */
		nearest?: boolean;
	};

	/** Whether the scene omits a number besides the values, such as the weight of a drawn type; the tooltip then shows too. */
	omits?: (scene: Scene) => boolean;

	/** A crosshair (`data-chart-tooltip="crosshair"`): `true` for the one of lines, through each marker `point|series|row`; or its own, as on a candlestick. */
	crosshair?: boolean | ((scene: Scene, ask: CrossAsk) => Scene);

	/** The lines of the tooltip of a row, from those it would have: a value per series that shows, and the total of a stack. */
	tooltip?: (data: Data, row: number, lines: TipLine[]) => TipLine[];
}

/** A type that is another type with some parts of its own, such as a diverging chart on the bar chart. */
export type TypeOn = Partial<ChartType> & { base: string };
```

## The scene

```ts
// src/chart/scene.ts
interface Base {
	/** The same mark in the next scene has the same key, so it moves rather than comes and goes. */
	key: string;

	/** Classes, and a style that does not move, such as the colour of its series. */
	class: string;
	style: string;

	/** The row of the table, from 0, for a stagger. */
	row: number;

	/** The series and the row of the table that it shows, from 0, for `data-series` and `data-row`. */
	source?: { series?: number; row?: number };

	/** More `data-` attributes, as in the published library, such as `place: "inside"`; "" for one without a value. */
	data?: Record<string, string>;

	opacity: number;

	/** When it goes, it fades where it is on the screen; when it comes, it fades in at its new place. */
	stay?: boolean;

	/** How much later than the others it starts, as a share of the time of a move. */
	delay?: number;

	/** How long it takes, as a share of the time of a move, if not the whole; and its own CSS ease, such as `linear`. */
	length?: number;
	ease?: string;

	/** Part of the frame of the chart, such as a name: a rebuild leaves it as it is. */
	frame?: boolean;

	/** An annotation: at a build it comes once the shapes have settled. */
	note?: boolean;

	/** A shape in a mask instead of the drawing, such as a copy of a column under the cover of a reference line. */
	into?: MaskKind;

	/** Shown only where the mask of that kind lets it, such as a reference line and its cover, or a bar with the gap of a break. */
	mask?: MaskKind;
}

/** A bar, a part of a stack. */
export interface Box extends Base {
	kind: "box";
	x: number;
	y: number;
	width: number;
	height: number;

	/** Rounded at the end that shows its value (`--tablechart-bar-radius`): the radius, and the side of its base, which stays square. */
	radius?: number;
	base?: "top" | "bottom" | "left" | "right";

	/** Round on every side, as a step of a waterfall that is not on the baseline. */
	floats?: boolean;
}

/** A line or an area: a height per row, and for an area a bottom per row. A row in a gap has no height. */
export interface Run extends Base {
	kind: "run";
	xs: number[];
	tops: number[];
	bottoms: number[] | null;
	gaps: boolean[];
	smooth: boolean;

	/** A step line: two points per row, one above the other where it steps, so none may be left out. */
	flat?: boolean;

	/** How much of it is shown, from its first row to its last, as when a line sweeps in from the left; all of it without. */
	reveal?: number;

	/** In a circle round this middle, as on a polar chart: `xs` are then angles, clockwise from the top, and the heights are radii. */
	polar?: { cx: number; cy: number };

	/** When each row starts and how long it takes, as shares of its time, as a polar line that grows out one category after the other. */
	rowTimes?: [delay: number, length: number][];

	/** An area that fades towards zero, as in the published library: where zero is, as a share of its height from its top. */
	fade?: number;
}

export interface Point extends Base {
	kind: "point";
	x: number;
	y: number;
	shape: Shape;
	open: boolean;
	size: number;

	/** On a large scatter chart, the rows whose markers are at the same spot and merged into this one. */
	merged?: number[];
}

/** A straight line: a gridline, a reference line, a leader. */
export interface Segment extends Base {
	kind: "segment";
	x1: number;
	y1: number;
	x2: number;
	y2: number;

	/** Across the whole plot, as a gridline: one that comes or goes has the ends of the others. */
	span?: boolean;

	/** The value of a gridline: one that comes starts where its value was, one that goes ends where its value will be. */
	level?: number;

	/** A short mark of an axis, by side: one that comes or goes has the ends of the others of its side, so it stays against the axis line. */
	tick?: string;

	/** A colour that changes with a move, as red, green and blue, such as of a border or of the line in a gap of a stack. */
	ink?: number[];

	/** A line that goes on to its label, as one path, so its dashes go on too. */
	elbow?: Elbow;

	/** A bracket from (x1, y1) to (x2, y2) over `at`, with round corners: up and down a column chart, or across a bar chart. */
	bracket?: { at: number; across: boolean };

	/** How much of it is drawn from its start, from 0 to 1, as a trend arrow or a bracket at a build. */
	draw?: number;

	/** An arrowhead this wide on each side, from its base at (x1, y1) to its tip at (x2, y2). */
	arrow?: number;

	/** A cut through a bar or an axis line, from (x1, y1) to (x2, y2), with `gap` between its two edges; `band` is the gap itself. */
	cut?: Cut;

	/** The middle it turns around when it moves, such as the leader of a slice round its ring, and its angle there, as on a text. */
	around?: [number, number];
	angle?: number;
}

/** A slice of a ring or pie: angles in radians, clockwise from the top. */
export interface Arc extends Base {
	kind: "arc";
	cx: number;
	cy: number;
	inner: number;
	outer: number;
	start: number;
	span: number;

	/** The width of the gap at each side, and the radius of its corners, in pixels: at its start, and at its end if other. */
	gap?: number;
	corner?: number;
	cornerEnd?: number;

	/** On a track, the end radius of the slice before it, which its start curves round. */
	follow?: number;
}

/** A number, a name or a label, centred on its place. */
export interface Text extends Base {
	kind: "text";
	x: number;
	y: number;
	text: string;

	/** The middle it turns around when it moves, such as the middle of a ring, so it goes round rather than across. */
	around?: [number, number];

	/** Its angle round that middle, clockwise from the top, so it turns as its slice does rather than the short way. */
	angle?: number;

	/** A share of its font size, for texts that get smaller together to fit. */
	fit?: number;

	/** A minus right before its digits goes outside its box, so the digits are centred on its place. */
	hang?: boolean;

	/** Its text is markup, such as a label with the author's own elements (`annotations/label-markup.ts`). */
	markup?: boolean;

	/** A label whose text in square brackets opens and closes with a move: the text before it, in it and after it, and its width. */
	bracket?: [string, string, string, number];

	/** How far that text is open, from 0 to 1. */
	open?: number;

	/** It moves while it fades in or out, such as the label of a line that parts from another, out from under that one's label. */
	slides?: boolean;

	/** The attribute and the translation key of its text, such as the key of a name in the table, so a translation script finds it. */
	translation?: [string, string];

	/** At the start of a build: the value fades in once its mark has nearly settled, rather than with it. */
	late?: boolean;

	/** The place of what it belongs to, such as the point of a line or the end of a bar: where it cannot be seen, it stays as near to it. */
	anchor?: [number, number];

	/** The box it is cut off at, such as its part of a stack, and its own size, so it is cut off as the part gets smaller. */
	clip?: [number, number, number, number];
	size?: [number, number];

	/** Where a number can go, in order, if it has a choice; numbers with the same `lineUp` take the same place where they can. */
	places?: Place[];
	lineUp?: string;

	/** Numbers of a lower rank are placed first; without one, those with a single place come before those with a choice. */
	rank?: number;

	/** Where not all numbers of its series fit: 0 for the first that gets room, null for one that is left out then. */
	importance?: number | null;

	/** The last row of those with the same value, which a number on a step line stands for. */
	until?: number;

	/** Its series shows only its important numbers. */
	keyed?: boolean;

	/** How strong its halo in the background colour is, from 0 to 1, so it fades with a move. */
	halo?: number;

	/** Its halo comes as it settles, as for a gridline through it; else before the marks under it reach it. */
	haloLate?: boolean;

	/** How far it has the colour of a number inside a column, from 0 to 1, as for a number of a line that goes onto one; and its colours. */
	over?: number;
	overInk?: OverInk;
}

/** A place for a text, and the place of what it belongs to there, such as the foot of a column for a number at its foot. */
export interface Place {
	x: number;
	y: number;
	anchor?: [number, number];

	/** A place to the side of a point, which keeps more room from numbers beside it. */
	aside?: boolean;

	/** Straight above or below its point. */
	straight?: boolean;

	/** Over a line, with a halo, for an important number with no clear place. */
	overLine?: boolean;
}

export type Mark = Box | Run | Point | Segment | Arc | Text;

export interface Scene {
	width: number;
	height: number;
	marks: Mark[];

	/** What the chart needs of its own, for a group with one scale. */
	needs?: Needs;

	/** Where the marks go, inside the room for the names and the axis, such as for a legend inside the plot. */
	plot?: { left: number; top: number; right: number; bottom: number };

	/** From a value of a series to its place along the value axis, and whether that axis goes across, as on a bar chart. */
	value?: { atOf: (series: number) => (value: number) => number; across: boolean; low?: number; cut?: ScaleCut | null; atY?: (value: number) => number };

	/** How many rows from the start do not fit and are left out, as on a candlestick; the line under the chart says so. */
	cropped?: number;
}
```

## The data and the state

```ts
// src/chart/data.ts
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
	 * A stack of its own around zero, as on a diverging chart (`readers/sides.ts`): where each value starts and ends, the total
	 * of a row, and the sum of each side, null for a side with nothing on. Its scale is as wide on both sides of zero, and the
	 * numbers along it are not negative.
	 */
	stack?: {
		levels: (data: Data, ask: Ask) => Level[][];
		total: (data: Data, row: number, on: number[]) => number;
		sides: (data: Data, row: number, on: number[]) => [number | null, number | null];
	};

	/** A drawn type with `series`: the columns after those series, such as a size, which are no series of their own. */
	more?: { names: string[]; values: (number | null)[][]; formats: Format[] };
}

/** What a layout is asked for: which series are off, and the empty scene that a build starts from. */
export interface Ask {
	off: ReadonlySet<number>;

	/** The series that are fainter, as others stand out; on lines and areas, without numbers. */
	muted?: ReadonlySet<number>;

	/** The scene of the whole chart, if series are off or wait: a number keeps its place beside its marker from there where it can. */
	whole?: Scene | null;
	stacked: boolean;
	smooth: boolean;

	/** Step lines: flat across each row. */
	flat?: boolean;
	empty: boolean;
	width: number;

	/** `data-chart-names-entrance="in-sequence"`: each name comes in with its row, rather than being there before the build. */
	namesInSequence?: boolean;

	/** The series with `data-chart="line"`: a line over the columns, on the same scale; and whether it and its markers have a halo. */
	lines?: ReadonlySet<number>;
	lineHalos?: { line: boolean; point: boolean };

	/** The rows of groups that are off: the other rows close up. */
	hidden?: ReadonlySet<number>;

	/** Values the scale reaches too, such as the set value of a reference line, so its line stays in the chart. */
	reach?: number[];
	reachX?: number[];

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

	/** The markers of a line show also without their numbers, for a tooltip of one marker (`data-chart-tooltip="point"`). */
	markers?: boolean;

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

	/** Whether series can be toggled off and on in the legend (`data-chart-legend="toggle"`). */
	toggles?: boolean;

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
```

## The frame

```ts
// src/chart/frame.ts
export interface Frame {
	width: number;
	height: number;

	/** The height of a line of text, and of the row of names under columns, higher if a name wraps. */
	line: number;
	nameRow?: number;

	/** From a value to its place along the value axis. */
	at: (value: number) => number;

	/** The lowest value of the scale, where a value rests when it is off, and the highest. */
	low: number;
	high: number;

	/** Where the value axis starts and ends: the bottom and top of a column chart, the left and right of a bar chart. */
	start: number;
	end: number;

	/** Where the marks go: inside the room for the names, the numbers of the axis and a number past a bar. */
	left: number;
	right: number;
	top: number;
	bottom: number;

	/** The numbers of the axis that are clear of each other, and how each is written. */
	ticks: number[];

	/** The values of the gridlines: at the numbers of the axis, and between them where there is room. */
	grid: number[];
	tickText: (value: number) => string;

	/** The side of the numbers of the value axis, or null without them. */
	axis: "left" | "right" | null;

	/** Whether a number of the axis is shown; its gridline always is. */
	numbered: (value: number) => boolean;

	/** From a value of a series to its place: on the right axis for a series with `data-axis="right"`. */
	atOf: (series: number) => (value: number) => number;

	/** The axis on the right, while series on both sides are on. */
	second: Second | null;

	/** The values go across, as on a bar chart. */
	across: boolean;

	/** What the chart needs of its own, for a group with one scale. */
	needs?: Needs;

	/** The break in the scale, if it has one. */
	cut: ScaleCut | null;
}
```

## The kit

The helpers on `Tablechart.kit`, and `kit` in the package.

| Helper | File | Is |
| --- | --- | --- |
| `LIBRARY_NAME` | `src/chart/config.ts` |  |
| `scaleOf` | `src/chart/scale/axis.ts` | From the data with a little room either side, or as the author asked, with about `count` ticks. |
| `thin` | `src/chart/scale/axis.ts` | Fewer ticks until `fits` agrees; the author's own ticks stay as they are. |
| `decimalsIn` | `src/chart/shared/format.ts` | Decimal places come from what the author wrote, so "1.0" keeps its zero. |
| `splitSign` | `src/chart/shared/format.ts` | The minus in front of a number, if the locale puts it there, and the rest of the number. |
| `avoidCollisions` | `src/chart/layout/collision.ts` | For each label, its first candidate that is inside `frame` and covers no mark and no label placed before it. The labels place in the order given, so the first ones get the best places. Null for a label with no room. The same input always gives the same answer, so a chart looks the same after every resize. |
| `adjusts` | `src/chart/colour/colour.ts` | Whether Tablechart adjusts this part of a chart for contrast: on unless `autocontrast` turns it off. |
| `inkerOf` | `src/chart/colour/colour.ts` |  |
| `markOf` | `src/chart/colour/colour.ts` | The bar or part of a stack that a number inside it belongs to. |
| `css` | `src/chart/colour/core/rgb.ts` | A colour as a CSS value. |
| `resolve` | `src/chart/colour/core/rgb.ts` | A colour as CSS resolves it in `element`, so a variable, `light-dark()` or `Canvas` gets its value there. |
| `rgbOf` | `src/chart/colour/core/rgb.ts` | Any CSS colour as `[red, green, blue, alpha]`, by painting it. |
| `PLAIN_CSS` | `src/chart/css-settings.ts` | The settings without a page, such as in the tests: the defaults of tablechart.css. |
| `written` | `src/chart/format.ts` | A value as the table would write it; `decimals` for numbers that are not in the table, such as those of an axis. |
| `plotHeightOf` | `src/chart/frame.ts` | The height of the plot, and the height its share of the width asks for before the minimum, which sets the steps of two axes. |
| `upright` | `src/chart/frame.ts` | Columns and lines: the values go up, with room above for a number, under the plot for the names, and beside it for the axis. |
| `dashOf` | `src/chart/measure.ts` | The `stroke-dasharray` of a line of `className` in pixels; empty if it is solid. |
| `textHeight` | `src/chart/measure.ts` | The height of a line of text of `className`. |
| `textSize` | `src/chart/measure.ts` | The font size of a text of `className`. |
| `textWidth` | `src/chart/measure.ts` | How wide a text of `className`, such as `tablechart-name`, is in the layer of the texts, without putting it on the page. |
| `wrappedHeight` | `src/chart/measure.ts` | The height of a text of `className` that wraps within `width`, as it shows; measured on the page, so only for texts that wrap. |
| `line` | `src/chart/charts/axes.ts` |  |
| `nameKey` | `src/chart/charts/common.ts` | The translation key of the name of `row`, if the table has one. |
| `groupOf` | `src/chart/charts/group.ts` | The bars of a row of `band`: `count` side by side, or one bar or stack, which takes `single` of the row. |
| `rowsAndAxes` | `src/chart/charts/rows-and-axes.ts` |  |
| `crosses` | `src/chart/annotations/clear-inside.ts` | Whether a straight line, upright or across, goes through a box. |
| `labelMarkup` | `src/chart/annotations/label-markup.ts` | The label of `spec` without the elements that match `leaveOut`, such as its caption; empty without text. |
| `plainOf` | `src/chart/annotations/label-markup.ts` | The text of markup as it shows, without its elements. |
| `rowAt` | `src/chart/interaction/rows.ts` | The row nearest to (x, y) along the names, such as across a column chart and down a bar chart; null outside the plot. `across`: the values go across, so the rows are one under the other. |
| `CROSS` | `src/chart/interaction/crosshair.ts` | The keys of the marks of the crosshair start with this. |
| `lineOf` | `src/chart/interaction/crosshair.ts` |  |
| `nameOf` | `src/chart/interaction/crosshair.ts` | The name of the row at the foot, where the names are, inside the chart; the names it covers are hidden while it shows. |
| `sizeOf` | `src/chart/interaction/crosshair.ts` | The size of a label with its padding (0.1em by 0.25em) and border (1px), as in tablechart.css; its lines are 1em high. |
| `VALUE` | `src/chart/interaction/crosshair.ts` |  |
| `valueX` | `src/chart/interaction/crosshair.ts` | The middle of a value label of `width`, against the axis line, or inside the plot without an axis. |
| `readSeries` | `src/chart/source/read-table.ts` |  |
| `readTable` | `src/chart/source/read-table.ts` | Every cell after the label is a value, one per series; the row's own value is its first. A note column is not. |
| `contrastOf` | `src/chart/colour/core/methods.ts` | How strong a contrast is, to compare with a minimum: the ratio, or the size of Lc, also if it is negative. |
| `Method` | `src/chart/colour/core/methods.ts` |  |
| `methodOf` | `src/chart/colour/core/methods.ts` | The method from `--tablechart-contrast-wcag`: 3 for APCA, else WCAG 2. |
| `BLACK` | `src/chart/colour/core/pick.ts` |  |
| `WHITE` | `src/chart/colour/core/pick.ts` |  |
| `patternShade` | `src/chart/shade.ts` | The ink of a pattern over `fill`: its own hue, shifted lighter or darker by `opacity` toward whichever of white or black has more contrast with `fill` under `method`. |
| `cssLength` | `src/chart/shared/settings.ts` |  |

## About Tablechart

Tablechart is free and open source, with the MIT license. The code, the issues and the releases are on GitHub: https://github.com/martinomagnifico/tablechart

If someone wants to support Tablechart, there is a Ko-fi page: https://ko-fi.com/martinomagnifico. A star on GitHub is also welcome.
