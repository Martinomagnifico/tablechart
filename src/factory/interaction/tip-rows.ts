// The tooltip of a row from the data: each value that is on and has arrived, with its series, the total of a stack and the note.
import { noteCell } from "../../js/build/read-table";
import { tableOf } from "../../js/shared/table";
import type { Ask, Data } from "../data";
import { written } from "../format";
import type { FactoryType } from "../types/registry";
import type { TipKey, TipLine, TipRow } from "./tip-content";

export interface RowAsk {
	figure: HTMLElement;
	data: Data;
	off: ReadonlySet<number>;

	/** Whether a cell waits for its step. */
	waiting?: Ask["waiting"];
	stacked: boolean;
	totalLabel: string;

	/** The key of a series; none on a chart with one series. */
	keyOf: (series: number) => TipKey | undefined;

	/** The lines of the type itself, such as open, high, low and close. */
	own?: FactoryType["tooltip"];
}

/** The full name in the table, also after a translation; the name under the chart may be a short one. */
export const titleOf = (figure: HTMLElement, data: Data, row: number): string =>
	tableOf(figure)?.querySelectorAll("tbody tr")[row]?.querySelector("th")?.textContent?.trim() || data.names[row] || "";

/** The tooltip of `row`, or null if none of its values shows. */
export const tipRowOf = ({ figure, data, off, waiting, stacked, totalLabel, keyOf, own }: RowAsk, row: number): TipRow | null => {
	const several = data.series.length > 1;
	const shown = data.series.flatMap((_one, series) => (off.has(series) || waiting?.(series, row) || data.values[series][row] == null ? [] : [series]));
	if (!shown.length) return null;

	// On a chart with groups of rows, the name of the group.
	const lines = shown.map((series): TipLine => ({
		name: several ? data.series[series].name : (data.rowGroups?.[row] ?? ""),
		value: written(data.values[series][row] ?? 0, data.formats[series]),
		key: several ? keyOf(series) : undefined,
	}));

	if (stacked && lines.length > 1) {
		const total = data.stack?.total(data, row, shown) ?? shown.reduce((sum, series) => sum + (data.values[series][row] ?? 0), 0);
		lines.push({ name: totalLabel, value: written(total, data.formats[shown[0]]) });
	}

	const note = noteCell(figure, row)?.textContent?.trim() || undefined;
	return { title: titleOf(figure, data, row), lines: own ? own(data, row, lines) : lines, note };
};

/** The tooltip of a slice of a donut or pie: its full name, and its value with the name of the column; null if it does not show. */
export const tipSliceOf = ({ figure, data, off, waiting, keyOf }: RowAsk, slice: number): TipRow | null => {
	const value = data.values[slice]?.[0];
	if (off.has(slice) || waiting?.(slice, 0) || value == null) return null;
	const row = data.slices?.rows[slice] ?? slice;
	const title = tableOf(figure)?.querySelectorAll("tbody tr")[row]?.querySelector("th")?.textContent?.trim() || data.series[slice].name;
	const note = noteCell(figure, row)?.textContent?.trim() || undefined;
	return { title, lines: [{ name: data.names[0] ?? "", value: written(value, data.formats[slice]), key: keyOf(slice) }], note };
};
