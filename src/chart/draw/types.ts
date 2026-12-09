// A drawn type: the shapes of each row, as an author makes them, upright with the values going up.
import type { ChartType } from "../types/registry";

/** One row of the table, for one series. */
export interface DrawRow {
	name: string;
	value: number;

	/** The row and the series in the table, from 0. */
	index: number;
	series: number;

	/** The middle of the place of the row, and how wide that place is. */
	x: number;
	band: number;

	/** The values of the columns after `series`, such as a size. */
	more: (number | null)[];
}

/** A place for a number: just past the shapes of the row on a side, in the middle of its first circle, or a point. */
export type NumberPlace = "above" | "below" | "left" | "right" | "inside" | [number, number];

export type DrawShape =
	| { kind: "line"; x1: number; y1: number; x2: number; y2: number }
	| { kind: "circle"; x: number; y: number; r: number }
	| { kind: "rect"; x: number; y: number; width: number; height: number }
	| { kind: "number"; places: NumberPlace[]; column?: number };

/** The drawing area: its scale, and the shapes a row may have. */
export interface DrawChart {
	/** Where a value is up the chart, and where zero is. */
	y: (value: number) => number;
	zero: number;

	/** A radius by area: `most` for the largest value of the columns after `series`. */
	size: (value: number | null, most: number) => number;

	line: (x1: number, y1: number, x2: number, y2: number) => DrawShape;
	circle: (x: number, y: number, r: number) => DrawShape;
	rect: (x: number, y: number, width: number, height: number) => DrawShape;

	/** The number of the row, at the first of `places` where it fits; without places, above the shapes (below, under zero). */
	number: (...places: NumberPlace[]) => DrawShape;

	/** The number of a column after `series` (`row.more[column]`), in its own format, with the same places. */
	more: (column: number, ...places: NumberPlace[]) => DrawShape;
}

export interface DrawType extends Partial<Omit<ChartType, "scene">> {
	draw: (row: DrawRow, chart: DrawChart) => DrawShape[];

	/** The height of the drawing area as a share of its width. */
	aspect?: number;

	/** The shapes on their side, with the values going to the right and the names before the rows. */
	across?: boolean;

	/** How many columns are series; the columns after them go in `row.more`. */
	series?: number;
}
