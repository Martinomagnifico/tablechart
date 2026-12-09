// A step line (`data-chart-shape="step"`): flat across the width of each row, and straight up or down to the next.
import type { Run } from "../scene";

/** The run with two points per row, at its left and its right edge, so it moves and steps as any other run. */
export const flattened = (run: Run, band: number): Run => {
	const twice = <T>(list: T[]): T[] => list.flatMap((one) => [one, one]);

	return {
		...run,
		flat: true,
		xs: run.xs.flatMap((x) => [x - band / 2, x + band / 2]),
		tops: twice(run.tops),
		bottoms: run.bottoms && twice(run.bottoms),
		gaps: twice(run.gaps),
	};
};

/** Per row, the first and the last row of those next to each other with the same value; a missing value is alone. */
export const levelsIn = (values: (number | null)[]): [number, number][] => {
	const found: [number, number][] = [];

	values.forEach((value, row) => {
		const last = found[row - 1];
		if (last && value !== null && values[row - 1] === value) last[1] = row;
		found.push(last && value !== null && values[row - 1] === value ? last : [row, row]);
	});

	return found;
};
