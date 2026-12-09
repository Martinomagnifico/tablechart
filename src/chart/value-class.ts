// A number gets the classes of its row, which can make it larger than the others.
import type { Data } from "./data";
import { written } from "./format";
import { textHeight, textWidth } from "./measure";

// --------------------------------------------------------------------------------------------------------------------

/** The class of a number in `row`, with the classes of its `tr`. */
export const valueClassOf = (data: Data, row: number): string => ["tablechart-value", ...(data.classes[row] ?? [])].join(" ");

/** The height of a number in `row`. */
export const valueHeightOf = (data: Data, row: number, layer: Element): number => textHeight(layer, valueClassOf(data, row));

/** The width of `value` of `series` in `row`. */
export const valueWidthOf = (data: Data, series: number, row: number, value: number, layer: Element): number => textWidth(written(value, data.formats[series]), layer, valueClassOf(data, row));

// --------------------------------------------------------------------------------------------------------------------

const classedRows = (data: Data): number[] => data.names.flatMap((_name, row) => (data.classes[row]?.length ? [row] : []));

/** The height of the tallest number of a row with classes; 0 without one. */
export const classedHeight = (data: Data, layer: Element): number => classedRows(data).reduce((most, row) => Math.max(most, valueHeightOf(data, row, layer)), 0);

/** The width of the widest number of a row with classes, the total of a stack too; 0 without one. */
export const classedWidth = (data: Data, stacked: boolean, layer: Element): number =>
	classedRows(data).reduce((most, row) => {
		const values = data.values.map((one) => one[row] ?? 0);
		const total = stacked ? values.reduce((sum, value) => sum + Math.max(value, 0), 0) : 0;
		const widths = values.map((value, series) => valueWidthOf(data, series, row, value, layer));
		return Math.max(most, total ? valueWidthOf(data, 0, row, total, layer) : 0, ...widths);
	}, 0);
