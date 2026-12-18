// Which numbers a stack shows: those inside its parts, per row, and its total.
import type { Data } from "../data";
import type { Pick } from "./pick";

export interface StackNumbers {
	parts: (row: number) => boolean;
	totals: boolean;
}

// Totals that are all the same, such as 100%, say nothing.
const allAlike = (totals: number[]): boolean => totals.length > 1 && totals.every((total) => Math.abs(total - totals[0]) < 1e-9 * Math.max(1, Math.abs(totals[0])));

/** With `auto`, no number inside a stack of one part, which is the same as its total, no totals that are all the same, and no sums of the sides on a diverging chart. */
export const stackNumbers = (data: Data, on: number[], stack: Pick["stack"]): StackNumbers => {
	if (stack !== "auto") return { parts: () => stack === "all" || stack === "parts", totals: stack === "all" || stack === "total" };
	const totalOf = (row: number) => data.stack?.total(data, row, on) ?? on.reduce((sum, series) => sum + (data.values[series][row] ?? 0), 0);
	const totals = !data.stack && !allAlike(data.names.map((_name, row) => totalOf(row)));
	return { parts: (row) => !totals || on.filter((series) => data.values[series][row]).length > 1, totals };
};
