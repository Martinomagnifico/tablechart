// Which numbers a stacked bar, column or diverging chart shows, from `data-chart-values` or the `values` option.
import { type Config, LIBRARY_NAME } from "../config";
import { type Stacker, stackTotal } from "../shared/stacks";
import type { Row, Series } from "../types";

const WORDS = ["auto", "all", "parts", "total", "none"];

/** The numbers inside the parts, per row, and whether the stacks have totals. */
export interface StackValues {
	parts: boolean[];
	totals: boolean;
}

// ---------------------------------------------------------------------------------------------------------------------------------

// The first word that is about a stack; a word that is only about a line, such as `first`, counts as `auto`.
const wordOf = (figure: HTMLElement, config: Config): string => {
	const words = (figure.getAttribute("data-chart-values") ?? config.values).trim().toLowerCase().split(/\s+/);
	const word = words.find((one) => WORDS.includes(one));
	if (!word && figure.hasAttribute("data-chart-values")) console.warn(`[${LIBRARY_NAME}] A stacked chart takes data-chart-values ${WORDS.join(", ")}.`);
	return word ?? "auto";
};

/** The parts of a row that have a value, by series: a series in two pieces, such as the middle answer of a diverging chart, counts once. */
export const partsIn = (row: Row, series: Series[]): number =>
	series.filter((one, index) => !one.off && !one.group && !row.cells[index]?.missing && row.cells[index]?.value).length;

// Totals that are all the same, such as stacks that each add up to 100%, say nothing.
const allAlike = (totals: number[]): boolean =>
	totals.length > 1 && totals.every((total) => Math.abs(total - totals[0]) < 1e-9 * Math.max(1, Math.abs(totals[0])));

/**
 * `auto`: the numbers inside the parts and the totals, but no number inside a stack of one part, which is the same as its total;
 * and no totals if every stack adds up to the same, such as 100%.
 */
export const stackValuesOf = (figure: HTMLElement, config: Config, rows: Row[], series: Series[], stack?: Stacker): StackValues => {
	const word = wordOf(figure, config);
	const every = (shown: boolean) => rows.map(() => shown);

	if (word === "all") return { parts: every(true), totals: true };
	if (word === "parts") return { parts: every(true), totals: false };
	if (word === "total") return { parts: every(false), totals: true };
	if (word === "none") return { parts: every(false), totals: false };

	const totals = !allAlike(rows.map((row) => stackTotal(row, series.length, stack)));
	return { parts: rows.map((row) => !totals || partsIn(row, series) > 1), totals };
};
