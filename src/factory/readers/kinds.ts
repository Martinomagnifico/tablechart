// A waterfall has a colour per kind of column: each kind becomes a series with values in its own rows, as rows with `data-group` do.
import { readTable } from "../../js/build/read-table";
import { LIBRARY_NAME } from "../../js/config";
import type { Data } from "../data";
import { FALLING, RISING, TOTAL } from "../charts/waterfall-levels";

// Each mismatch is reported once, not again at every layout.
const reported = new Set<string>();

/** The author's total always wins; a total that is more than 1% off the steps before it is only reported in the console. */
const checkTotal = (stated: number, computed: number): void => {
	if (Math.abs(stated - computed) <= Math.abs(computed) / 100) return;

	const message =
		`[${LIBRARY_NAME}] A total reads ${stated}, but the steps before it add up to ` +
		`${Number(computed.toFixed(6))}. The chart shows your number.`;

	if (reported.has(message)) return;
	reported.add(message);
	console.warn(message);
};

// ---------------------------------------------------------------------------------------------------------------------------------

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
