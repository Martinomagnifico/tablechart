// The change a trend arrow or a bracket shows: its two values, and the change in percent for `{value}`, or as a check of the author's number.
import { LIBRARY_NAME } from "../../js/config";
import { numberIn } from "../../js/shared/format";
import type { Ask, Data } from "../data";
import { written } from "../format";
import type { ChangeSpec } from "./change-specs";

/** The series it uses: the one asked for, if it is on, or else the first that is on; null if none is. */
export const changeSeries = (spec: ChangeSpec, data: Data, ask: Ask): number | null => {
	if (spec.series !== null) return spec.series < data.series.length && !ask.off.has(spec.series) ? spec.series : null;
	const first = data.series.findIndex((_one, series) => !ask.off.has(series) && !ask.lines?.has(series));
	return first < 0 ? null : first;
};

/** The value of a row: on a stack or with groups, the total of what is on. */
export const rowValue = (data: Data, ask: Ask, series: number, row: number): number | null => {
	if (!ask.stacked && !data.grouped) return data.values[series]?.[row] ?? null;
	const on = data.series.flatMap((_one, index) => (ask.off.has(index) || ask.lines?.has(index) ? [] : [index]));
	const values = on.map((index) => data.values[index][row]).filter((value): value is number => value !== null);
	return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
};

/** The rows it goes from and to; null if one is not there. */
export const changeRows = (spec: ChangeSpec, data: Data): [number, number] | null => {
	const [from, to] = [spec.from ?? 0, spec.to ?? data.names.length - 1];
	const there = (row: number) => row >= 0 && row < data.names.length;
	return there(from) && there(to) && from !== to ? [from, to] : null;
};

/** The change in percent: over a number of years, the yearly rate of a trend; else from the first value to the second. */
export const changeOf = (spec: ChangeSpec, from: number, to: number): number | null => {
	if (!from) return null;
	if (spec.kind === "trend" && spec.years !== null) return from > 0 && to > 0 ? ((to / from) ** (1 / spec.years) - 1) * 100 : null;
	return ((to - from) / Math.abs(from)) * 100;
};

const PERCENT = { prefix: "", suffix: "%", decimals: 0 };

/** A change as a label writes it, with a plus for a rise. */
export const changeText = (change: number): string => (Math.round(change) > 0 ? "+" : "") + written(change, PERCENT);

const warned = new Set<string>();

/** The author's number always shows; if it is not the change, a warning in the console says so, once. */
export const checkChange = (text: string, change: number, from: number, to: number, spec: ChangeSpec): void => {
	const stated = numberIn(text);
	if (Number.isNaN(stated) || Math.abs(stated - change) <= 0.5 + 1e-9) return;

	const over = spec.kind === "trend" && spec.years !== null ? ` over ${spec.years} years` : "";
	const message = `[${LIBRARY_NAME}] An annotation reads ${stated}%, but ${from} to ${to}${over} is ${Number(change.toFixed(2))}%. The chart shows your number.`;
	if (warned.has(message)) return;
	warned.add(message);
	console.warn(message);
};
