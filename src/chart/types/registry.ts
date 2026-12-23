// The chart types: each turns the data into a scene. Columns, bars, lines and areas are added as a user's type would be.
import type { Ask, Data } from "../data";
import type { Scene } from "../scene";
import type { TipKey, TipLine, TipRow } from "../interaction/tip-content";
import type { Area } from "../interaction/rows";
import type { CrossAsk } from "../interaction/crosshair";
import type { Sample } from "../legend";
import { drawType } from "../draw/type";
import type { DrawType } from "../draw/types";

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

const types = new Map<string, ChartType>();

/**
 * Adds a chart type, for `data-chart="name"`: with `draw`, the shapes of each row; with a `base`, the parts of that type it does not have.
 */
export const addType = (name: string, type: ChartType | TypeOn | DrawType): void => {
	if ("draw" in type) {
		types.set(name, drawType(type));
		return;
	}

	if (!("base" in type)) {
		types.set(name, type);
		return;
	}

	const { base, ...own } = type;
	const from = types.get(base);
	if (from) types.set(name, { ...from, ...own });
	else console.warn(`[Tablechart] The type "${name}" needs the type "${base}", which is not there.`);
};

export const typeOf = (name: string): ChartType | undefined => types.get(name);

/** Whether the rows of a type go down, as on a bar chart. */
export const goesAcross = (type: ChartType): boolean => type.boxes === "bar" || !!type.across;
