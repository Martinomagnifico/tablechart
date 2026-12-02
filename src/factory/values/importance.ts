// How important each value of a series is: 0 for the first that gets room, where not all numbers fit.
import { trendOf } from "../../js/scale/trend";
import type { Key } from "./pick";

// From here on, the importance of a value that is not a key one, where all that fit are asked for.
export const NOT_KEY = 1000;

type Values = (number | null)[];

const knownOf = (values: Values): number[] => values.flatMap((value, row) => (value === null ? [] : [row]));

/** The rows of `keys`, in order: pinned rows, then the last, the first, the highest and the lowest, and those far from the trend. */
const keyRows = (values: Values, keys: readonly Key[], pinned: boolean[] = []): number[] => {
	const known = knownOf(values);
	if (!known.length) return [];
	const value = (row: number): number => values[row] ?? 0;
	const best = (better: (row: number, than: number) => boolean) => known.reduce((found, row) => (better(row, found) ? row : found));

	const rowsOf: Record<Key, () => number[]> = {
		last: () => known.slice(-1),
		first: () => known.slice(0, 1),
		highest: () => [best((row, than) => value(row) > value(than))],
		lowest: () => [best((row, than) => value(row) < value(than))],
		outliers: () => trendOf(known.map((row) => ({ x: row, y: value(row) })))?.outside.map((point) => point.x) ?? [],
	};

	const order: Key[] = ["last", "first", "highest", "lowest", "outliers"];
	return [...known.filter((row) => pinned[row]), ...order.filter((key) => keys.includes(key)).flatMap((key) => rowsOf[key]())];
};

const ranked = (rows: number[]): Map<number, number> => new Map([...new Set(rows)].map((row, index) => [row, index]));

/** Of a line: only its key rows. */
export const lineImportance = (values: Values, keys: readonly Key[], pinned?: boolean[]): Map<number, number> => ranked(keyRows(values, keys, pinned));

/** Of columns and bars: the highest and the lowest, with rows in order also the outliers, and then every row by its size. */
export const sizeImportance = (values: Values, ordered: boolean, pinned?: boolean[]): Map<number, number> => {
	const size = (row: number): number => Math.abs(values[row] ?? 0);
	const bySize = knownOf(values).sort((first, second) => size(second) - size(first) || first - second);
	return ranked([...keyRows(values, ordered ? ["highest", "lowest", "outliers"] : ["highest", "lowest"], pinned), ...bySize]);
};
