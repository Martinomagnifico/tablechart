// A waterfall has a colour per kind of column: each kind becomes a series with values in its own rows, as rows with `data-group` do.
import { readTable } from "../../js/build/read-table";
import { checkTotal } from "../../js/charts/waterfall";
import type { Data } from "../data";
import { FALLING, RISING, TOTAL } from "../charts/waterfall-levels";

/** The kind of each row, from `data-kind="total"` and the sign of a step. A total that the steps before it miss is reported. */
const kindsOfRows = (figure: HTMLElement, values: (number | null)[], langattribute: string | false): number[] => {
	const rows = readTable(figure, langattribute);
	let running = 0;
	let stepped = false;

	return values.map((value, row) => {
		if (rows[row]?.isTotal) {
			if (stepped && value !== null) checkTotal(value, running);
			[running, stepped] = [value ?? running, false];
			return TOTAL;
		}

		running += value ?? 0;
		stepped = true;
		return (value ?? 0) < 0 ? FALLING : RISING;
	});
};

export const kindsOf = (figure: HTMLElement, data: Data, langattribute: string | false): Data => {
	const values = data.values[0] ?? [];
	const kinds = kindsOfRows(figure, values, langattribute);
	const column = data.series[0];

	return {
		...data,
		waterfall: true,
		grouped: true,
		pinned: undefined,
		rowGroups: undefined,
		series: [RISING, FALLING, TOTAL].map(() => ({ ...column, key: null, focus: false })),
		values: [RISING, FALLING, TOTAL].map((kind) => values.map((value, row) => (kinds[row] === kind ? value : null))),
		formats: [RISING, FALLING, TOTAL].map(() => data.formats[0]),
	};
};
