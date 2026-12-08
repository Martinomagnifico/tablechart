// A drawn type: the sketch of each row, as an author makes it, upright with the values going up.
import type { FactoryType } from "../types/registry";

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

export type Sketch =
	| { kind: "line"; x1: number; y1: number; x2: number; y2: number }
	| { kind: "circle"; x: number; y: number; r: number }
	| { kind: "rect"; x: number; y: number; width: number; height: number }
	| { kind: "number"; x?: number; y?: number };

/** The drawing area: its scale, and the shapes a sketch may have. */
export interface DrawChart {
	/** Where a value is up the chart, and where zero is. */
	y: (value: number) => number;
	zero: number;

	/** A radius by area: `most` for the largest value of the columns after `series`. */
	size: (value: number | null, most: number) => number;

	line: (x1: number, y1: number, x2: number, y2: number) => Sketch;
	circle: (x: number, y: number, r: number) => Sketch;
	rect: (x: number, y: number, width: number, height: number) => Sketch;

	/** The number of the row: at (x, y), or without them, just past the other shapes of the row. */
	number: (x?: number, y?: number) => Sketch;
}

export interface DrawType extends Partial<Omit<FactoryType, "scene">> {
	draw: (row: DrawRow, chart: DrawChart) => Sketch[];

	/** The height of the drawing area as a share of its width. */
	aspect?: number;

	/** The sketch on its side, with the values going to the right and the names before the rows. */
	across?: boolean;

	/** How many columns are series; the columns after them go in `row.more`. */
	series?: number;
}
