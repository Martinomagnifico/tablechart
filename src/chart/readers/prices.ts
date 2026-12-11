// A candlestick chart: the first four value columns are the open, the high, the low and the close of each row, as published.
import type { Data } from "../data";

export const [OPEN, HIGH, LOW, CLOSE] = [0, 1, 2, 3];

/** Only the first four value columns; a column with `data-group` is not one of them. A row without all four has none, so no candle. */
export const pricesOf = (_figure: HTMLElement, data: Data): Data => {
	const values = data.values.slice(0, 4);
	const rowCount = data.names.length;
	let cleanValues = values;

	if (values.length < 4) {
		cleanValues = values.map(() => new Array<number | null>(rowCount).fill(null));
	} else {
		const [open, high, low, close] = values;
		let hasMissing = false;
		for (let row = 0; row < rowCount; row++) {
			if (open[row] === null || high[row] === null || low[row] === null || close[row] === null) {
				hasMissing = true;
				break;
			}
		}

		if (hasMissing) {
			cleanValues = Array.from({ length: 4 }, () => new Array<number | null>(rowCount).fill(null));
			for (let row = 0; row < rowCount; row++) {
				if (open[row] !== null && high[row] !== null && low[row] !== null && close[row] !== null) {
					cleanValues[0][row] = open[row];
					cleanValues[1][row] = high[row];
					cleanValues[2][row] = low[row];
					cleanValues[3][row] = close[row];
				}
			}
		}
	}

	return {
		...data,
		rowGroups: undefined,
		pinned: undefined,
		series: data.series.slice(0, 4),
		values: cleanValues,
		formats: data.formats.slice(0, 4),
	};
};

/** Open, high, low and close of a row, or null if one is missing. */
export const pricesAt = (data: Data, row: number): [number, number, number, number] | null => {
	const prices = [OPEN, HIGH, LOW, CLOSE].map((series) => data.values[series]?.[row] ?? null);
	return prices.every((price) => price !== null) ? (prices as [number, number, number, number]) : null;
};
