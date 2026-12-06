// The chart types of the factory: each turns the data into a scene. Columns, bars, lines and areas are added as a user's type would be.
import type { Ask, Data } from "../data";
import type { Scene } from "../scene";
import type { TipLine } from "../interaction/tip-content";

export interface FactoryType {
	/** The scene of one state of the chart; `layer` is where text is measured. */
	scene: (data: Data, ask: Ask, layer: Element) => Scene;

	/** How it builds: its marks one row after the other, or swept in from the left, as lines. */
	build: "rows" | "sweep";

	/** Boxes along a value axis: edges where the contrast is too low, whole pixels, patterns and the checks of bars. */
	boxes?: "column" | "bar";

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

	/** The lines of the tooltip of a row, from those it would have: a value per series that shows, and the total of a stack. */
	tooltip?: (data: Data, row: number, lines: TipLine[]) => TipLine[];
}

const types = new Map<string, FactoryType>();

/** Adds a chart type, for `data-factory="name"`. */
export const addFactoryType = (name: string, type: FactoryType): void => {
	types.set(name, type);
};

export const typeOf = (name: string): FactoryType | undefined => types.get(name);
