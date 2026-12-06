// A donut or pie has a slice per row: each row becomes a series of one value, so its colour, legend name and toggle are those of a series.
import { readTable } from "../../js/build/read-table";
import type { Data } from "../data";
import { formatOf } from "../format";

/** The rows of the table as slices, without the total row, whose value goes in the middle. */
export const slicesOf = (figure: HTMLElement, data: Data, langattribute: string | false): Data => {
	const rows = readTable(figure, langattribute);
	const parts = rows.flatMap((row, index) => (row.isTotal ? [] : [index]));
	const stated = rows.find((row) => row.isTotal);
	const column = data.series[0];
	const total = stated && !stated.sums ? { value: stated.value, format: formatOf([stated]) } : { value: null, format: data.formats[0] };

	return {
		names: [column?.name ?? ""],
		series: parts.map((row) => ({ ...column, name: data.names[row], key: data.keys?.[row] ?? null, focus: false, pattern: null })),
		values: parts.map((row) => [data.values[0]?.[row] ?? null]),
		formats: parts.map(() => data.formats[0]),
		classes: [[]],
		keys: data.keys ? [column?.key ?? null] : undefined,
		keyAttribute: data.keyAttribute,
		pinned: [false],
		slices: { rows: parts, classes: parts.map((row) => data.classes[row]), total },
	};
};
