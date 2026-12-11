// Charts with more rows than fit: the rows go together in groups, so a browser never has more marks than it can move.
import type { Ask, Data } from "../data";

/** At most this many boxes in a chart; tens of thousands make a phone stop responding. */
export const MOST_BOXES = 2000;

// A group of columns is at least this wide, in pixels.
const NARROWEST = 2;

/** How many rows go into one group: 1 if every row fits in `room`, the width of the chart. */
export const groupSizeOf = (rows: number, series: number, room: number): number => {
	const byBoxes = Math.floor(MOST_BOXES / Math.max(series, 1));
	const byRoom = Math.floor(room / NARROWEST);
	return Math.ceil(rows / Math.max(1, Math.min(byBoxes, byRoom)));
};

const sizeOf = (value: number | null): number => (value === null ? -1 : Math.abs(value));

/** Each group shows its tallest row: per series side by side, and in a stack the row with the largest stack, so it stays whole. */
export const compact = (data: Data, ask: Ask, size: number): Data => {
	if (size <= 1) return data;

	const count = data.names.length;
	const seriesCount = data.values.length;
	const groupCount = Math.ceil(count / size);
	const names = new Array<string>(groupCount);

	for (let group = 0; group < groupCount; group++) names[group] = data.names[group * size];

	if (ask.stacked || data.grouped) {
		const picked = new Array<number>(groupCount);
		const onSeries: number[] = [];
		for (let series = 0; series < seriesCount; series++) {
			if (data.grouped || !ask.off.has(series)) onSeries.push(series);
		}

		for (let group = 0; group < groupCount; group++) {
			const start = group * size;
			const end = Math.min(start + size, count);
			let bestRow = start;
			let bestScore = -Infinity;

			for (let row = start; row < end; row++) {
				let score = data.grouped ? -1 : 0;
				for (let index = 0; index < onSeries.length; index++) {
					const value = data.values[onSeries[index]][row];
					if (data.grouped) {
						const abs = sizeOf(value);
						if (abs > score) score = abs;
					} else if (value !== null) {
						score += Math.abs(value);
					}
				}
				if (score > bestScore) {
					bestScore = score;
					bestRow = row;
				}
			}
			picked[group] = bestRow;
		}

		const values = data.values.map((seriesValues) => {
			const out = new Array<number | null>(groupCount);
			for (let group = 0; group < groupCount; group++) out[group] = seriesValues[picked[group]];
			return out;
		});
		return { ...data, pinned: undefined, names, values };
	}

	const values = data.values.map((seriesValues) => {
		const out = new Array<number | null>(groupCount);
		for (let group = 0; group < groupCount; group++) {
			const start = group * size;
			const end = Math.min(start + size, count);
			let bestRow = start;
			let bestSize = sizeOf(seriesValues[start]);
			for (let row = start + 1; row < end; row++) {
				const candidate = sizeOf(seriesValues[row]);
				if (candidate > bestSize) {
					bestSize = candidate;
					bestRow = row;
				}
			}
			out[group] = seriesValues[bestRow];
		}
		return out;
	});

	return { ...data, pinned: undefined, names, values };
};

// ---------------------------------------------------------------------------------------------------------------------------------

// A group of a line or area is at most this wide, in pixels: with its lowest and highest row, two points per pixel.
const LINE_GROUP = 1;

/** How many rows of a line or area go into one group: 1 if every row has half a pixel. */
export const lineGroupSizeOf = (rows: number, room: number): number => {
	const groups = Math.max(1, Math.floor(room / LINE_GROUP));
	return rows > groups * 2 ? Math.ceil(rows / groups) : 1;
};

/** Each group keeps its lowest and highest row: per series side by side, and in a stack those of the stack, so areas still meet. */
export const compactRuns = (data: Data, ask: Ask, size: number): Data => {
	if (size <= 1) return data;

	const count = data.names.length;
	const seriesCount = data.values.length;
	const groupCount = Math.ceil(count / size);
	const outLength = groupCount * 2;
	const names = new Array<string>(outLength);

	for (let group = 0; group < groupCount; group++) {
		const start = group * size;
		const end = Math.min(start + size, count) - 1;
		names[group * 2] = data.names[start];
		names[group * 2 + 1] = data.names[end];
	}

	if (ask.stacked) {
		const picked = new Array<number>(outLength);
		const onSeries: number[] = [];
		for (let series = 0; series < seriesCount; series++) {
			if (!ask.off.has(series)) onSeries.push(series);
		}

		for (let group = 0; group < groupCount; group++) {
			const start = group * size;
			const end = Math.min(start + size, count);
			let lowRow = start;
			let highRow = start;
			let lowVal = Infinity;
			let highVal = -Infinity;

			for (let row = start; row < end; row++) {
				let sum = 0;
				for (let index = 0; index < onSeries.length; index++) sum += data.values[onSeries[index]][row] ?? 0;
				if (sum < lowVal) { lowVal = sum; lowRow = row; }
				if (sum > highVal) { highVal = sum; highRow = row; }
			}

			picked[group * 2] = lowRow < highRow ? lowRow : highRow;
			picked[group * 2 + 1] = lowRow < highRow ? highRow : lowRow;
		}

		const values = data.values.map((seriesValues) => {
			const out = new Array<number | null>(outLength);
			for (let index = 0; index < outLength; index++) out[index] = seriesValues[picked[index]];
			return out;
		});
		return { ...data, pinned: undefined, names, values };
	}

	const values = data.values.map((seriesValues) => {
		const out = new Array<number | null>(outLength);
		for (let group = 0; group < groupCount; group++) {
			const start = group * size;
			const end = Math.min(start + size, count);
			let lowRow = -1;
			let highRow = -1;
			let lowVal = Infinity;
			let highVal = -Infinity;

			for (let row = start; row < end; row++) {
				const value = seriesValues[row];
				if (value === null) continue;
				if (value < lowVal) { lowVal = value; lowRow = row; }
				if (value > highVal) { highVal = value; highRow = row; }
			}

			if (lowRow < 0) {
				out[group * 2] = seriesValues[start];
				out[group * 2 + 1] = seriesValues[start];
			} else {
				const first = lowRow < highRow ? lowRow : highRow;
				const second = lowRow < highRow ? highRow : lowRow;
				out[group * 2] = seriesValues[first];
				out[group * 2 + 1] = seriesValues[second];
			}
		}
		return out;
	});

	return { ...data, pinned: undefined, names, values };
};
