// A diverging chart, for answers on a scale: each row is one bar around a line at zero. A series with `data-side="left"`
// goes to the left, the one with `data-side="middle"` is split in half across zero, and the others go to the right.
import type { StackPiece } from "../shared/stacks";
import type { ChartType, Row, Series } from "../types";
import { bar } from "../kit";

// The values in the table stay as they are: the side shows the direction, so a value counts as a positive number.
const sizeOf = (row: Row, seriesIndex: number) => {
	const cell = row.cells[seriesIndex] ?? row.cells[0];
	return { cell, size: cell.missing ? 0 : Math.abs(cell.value) };
};

/**
 * Each side stacks outwards from zero. The middle series is split in half across zero. The left series start with the one nearest
 * the middle in the table, the right series follow the table.
 */
const divergingStack = (row: Row, series: Series[]): StackPiece[] => {
	const pieces: StackPiece[] = [];
	const onSide = (side: Series["side"]) => series.flatMap((one, seriesIndex) => (one.side === side ? [seriesIndex] : []));
	let left = 0;
	let right = 0;

	for (const seriesIndex of onSide("middle").slice(0, 1)) {
		const { cell, size } = sizeOf(row, seriesIndex);
		pieces.push({ from: 0, to: -size / 2, cell, series: seriesIndex, side: "left" }, { from: 0, to: size / 2, cell, series: seriesIndex, side: "right" });
		left = -size / 2;
		right = size / 2;
	}

	for (const seriesIndex of onSide("left").reverse()) {
		const { cell, size } = sizeOf(row, seriesIndex);
		pieces.push({ from: left, to: left - size, cell, series: seriesIndex });
		left -= size;
	}

	for (const seriesIndex of onSide("right")) {
		const { cell, size } = sizeOf(row, seriesIndex);
		pieces.push({ from: right, to: right + size, cell, series: seriesIndex });
		right += size;
	}

	return pieces;
};

/** Always stacked, with a scale as wide on both sides of zero, and numbers along the axis that are not negative. */
export const diverging: ChartType = {
	...bar,
	stack: divergingStack,
	symmetric: true,
	unsigned: true,
};
