import { BAR_CLASS, PIECE_CLASS } from "../config";
import { timing } from "./timing";
import { svgEl, withRow } from "../draw/svg";
import type { Cell, Geometry, Row } from "../types";

export interface GroupBar {
	series: number;
	offset: number;
	cell: Cell;
}

/** A group takes 70% of the band, and the gap between two bars is 15% of a bar. */
export const groupLayout = (band: number, count: number, barMax: number) => {
	const gap = 0.15;
	const size = Math.min((band * 0.7) / (count + (count - 1) * gap), barMax);
	const total = count * size + (count - 1) * size * gap;

	return {
		size,
		gap: size * gap,
		offset: (seriesIndex: number) => -total / 2 + seriesIndex * size * (1 + gap),
	};
};

export const seriesMark = (geo: Geometry, row: Row, seriesIndex: number) => {
	const one = geo.series[seriesIndex];
	const focused = geo.series.some((other) => other.focus);
	const muted = focused && !one.focus;

	return {
		"data-series": seriesIndex + 1,
		...(muted && { "data-muted": "" }),
		style: `--n:${seriesIndex}; --m:${muted ? 1 : 0}; --palette:var(--tablechart-color-${seriesIndex + 1}); ${timing("--i", row.slot)}`,
	};
};

export interface StackPiece {
	from: number;
	to: number;
	cell: Cell;
	series: number;

	/** For a series in two pieces, such as the middle answer of a diverging chart: which piece this is. */
	side?: "left" | "right";
}

/** How a chart type stacks a row itself, such as a diverging chart, which puts series to the left of zero, also if their values are positive. */
export type Stacker = (row: Row, count: number) => StackPiece[];

/**
 * Values above zero stack up from zero, values below zero stack down from it. A missing value takes no room.
 * A running stack adds each value to the one before it instead, so a line never jumps to the other side.
 */
export const stackOf = (row: Row, count: number, running = false, own?: Stacker): StackPiece[] => {
	if (own) return own(row, count);
	let up = 0;
	let down = 0;

	return Array.from({ length: count }, (_, seriesIndex) => {
		const cell = row.cells[seriesIndex] ?? row.cells[0];
		const value = cell.missing ? 0 : cell.value;

		if (running) {
			const from = up;
			up += value;
			return { from, to: up, cell, series: seriesIndex };
		}

		if (value < 0) {
			const from = down;
			down += value;
			return { from, to: down, cell, series: seriesIndex };
		}

		const from = up;
		up += value;
		return { from, to: up, cell, series: seriesIndex };
	});
};

/** How far a stack reaches above and below zero. */
export const stackReach = (row: Row, count: number, running = false, own?: Stacker): { top: number; bottom: number } => {
	const pieces = stackOf(row, count, running, own);

	return {
		top: Math.max(0, ...pieces.map((piece) => piece.to)),
		bottom: Math.min(0, ...pieces.map((piece) => piece.to)),
	};
};

/** The sum of a stack: its parts above zero less its parts below. */
export const stackTotal = (row: Row, count: number, own?: Stacker): number => {
	const { top, bottom } = stackReach(row, count, false, own);
	return top + bottom;
};

/** The colour of a series on a number inside one of its pieces, so its ink follows the fill. */
export const inkOf = (label: HTMLElement, geo: Geometry, seriesIndex: number): void => {
	const focused = geo.series.some((one) => one.focus);
	label.style.setProperty("--n", String(seriesIndex));
	label.style.setProperty("--m", focused && !geo.series[seriesIndex].focus ? "1" : "0");
	label.style.setProperty("--palette", `var(--tablechart-color-${seriesIndex + 1})`);
};

/** Marks the end of a bar that shows its value, to be rounded when `--tablechart-bar-radius` is set. */
export const endOf = (geo: Geometry, side: "top" | "bottom" | "left" | "right"): Record<string, string> =>
	geo.barRadius ? { "data-end": side } : {};

/** Whether another piece of the stack starts where this one ends, so this one leaves a gap at its far end. Not at zero, not at the end. */
export const gapAfter = (pieces: StackPiece[], pieceIndex: number): boolean =>
	pieces.some((other, otherIndex) => {
		const shown = !other.cell.missing && other.to !== other.from;
		return otherIndex !== pieceIndex && shown && other.from === pieces[pieceIndex].to;
	});

/** The pieces of a stack are in one group, so it grows as one bar. */
export const stackMarks = (
	geo: Geometry,
	row: Row,
	rowIndex: number,
	attrs: Record<string, string | number> = {},
	origin = "",
	zero?: number
) => {
	const bar = { class: withRow(BAR_CLASS, row), "data-kind": "bar", "data-row": rowIndex + 1, ...attrs };

	// A stack with parts on both sides of zero grows from zero, not from its end. `--_zero` is that place for a clip, as a share of the stack.
	const style = timing("--i", row.slot) + (origin ? `; transform-origin: ${origin}` : "") + (zero !== undefined ? `; --_zero: ${zero}` : "");
	const group = svgEl("g", { ...bar, "data-stack": "", style });
	geo.svg.appendChild(group);

	return (seriesIndex: number, shape: Record<string, string | number>) => {
		// Its row and direction too, so a piece can grow on a step of its own.
		const grow: Record<string, string | number> = attrs["data-grow"] !== undefined ? { "data-grow": attrs["data-grow"] } : {};

		group.appendChild(
			svgEl("rect", { ...grow, ...shape, class: withRow(PIECE_CLASS, row), "data-row": rowIndex + 1, ...seriesMark(geo, row, seriesIndex) })
		);
	};
};
