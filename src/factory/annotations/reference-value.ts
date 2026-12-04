// The value of a reference line: the number that was set, or the mean or median of what is on.
import type { Ask, Data } from "../data";
import type { ReferenceSpec } from "./specs";

/** The mean or the median of `numbers`, each counted as often as its weight says. */
export const averageOf = (asked: string, numbers: number[], weights: number[]): number | null => {
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	if (!total) return null;
	if (asked === "mean") return numbers.reduce((sum, value, index) => sum + value * weights[index], 0) / total;

	const sorted = numbers.map((value, index) => [value, weights[index]]).sort((first, second) => first[0] - second[0]);
	let reached = 0;

	for (const [index, [value, weight]] of sorted.entries()) {
		reached += weight;

		// Exactly half way: between this number and the next.
		if (Math.abs(reached - total / 2) < 1e-9 && sorted[index + 1]) return (value + sorted[index + 1][0]) / 2;
		if (reached > total / 2) return value;
	}

	return null;
};

/** The series a line counts: the one asked for, or the first that is on. */
export const seriesOf = (spec: ReferenceSpec, data: Data, ask: Ask): number => {
	if (spec.series !== null && spec.series < data.series.length) return spec.series;
	const first = data.series.findIndex((_one, series) => !ask.off.has(series));
	return Math.max(first, 0);
};

/**
 * The values a mean or a median counts, per row that has one: on a stack the totals of what is on; with groups, each row in
 * the group that is on; else those of its series.
 */
export const countedOf = (spec: ReferenceSpec, data: Data, ask: Ask): (number | null)[] => {
	const on = data.series.flatMap((_one, series) => (ask.off.has(series) || ask.lines?.has(series) ? [] : [series]));

	return data.names.map((_name, row) => {
		if (ask.stacked || data.grouped) {
			const values = on.map((series) => data.values[series][row]).filter((value): value is number => value !== null);
			return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
		}

		return data.values[seriesOf(spec, data, ask)][row];
	});
};

/** The value of a line on the value axis; null if it asks for something that is not a number, `mean` or `median`. */
export const referenceValue = (spec: ReferenceSpec, data: Data, ask: Ask): number | null => {
	if (spec.asked !== "mean" && spec.asked !== "median") {
		const value = Number.parseFloat(spec.asked);
		return Number.isFinite(value) ? value : null;
	}

	const numbers = countedOf(spec, data, ask).filter((value): value is number => value !== null);
	return averageOf(spec.asked, numbers, numbers.map(() => 1));
};
