import { decimalsIn } from "../chart/kit";
import type { Cell, Series } from "../chart/public-types";

/**
 * The sum of the values of a row, as the top of its stack; written with the most decimals of its parts. On a diverging chart it is
 * the net share, as the chart shows it: the left side counts against, and the middle answer is left out.
 */
export const sumOf = (cells: Cell[], series: Series[] = []): Cell | undefined => {
	const known = cells.filter((cell) => !cell.missing);
	const widest = known.reduce((most, cell) => (decimalsIn(cell.number) > decimalsIn(most.number) ? cell : most), known[0] ?? cells[0]);
	if (!widest) return undefined;

	const value = cells.reduce((total, cell, index) => {
		const side = series[index]?.side;
		if (cell.missing || side === "middle") return total;
		return side === "left" ? total - Math.abs(cell.value) : total + cell.value;
	}, 0);
	return { ...widest, raw: "", number: value.toFixed(decimalsIn(widest.number)), missing: !known.length, value };
};

