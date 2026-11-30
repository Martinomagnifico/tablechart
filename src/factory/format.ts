// Numbers as the table writes them: with its decimals and the text around them, such as € or %, in the language of the page.
import { decimalsIn } from "../js/shared/format";
import type { Cell } from "../js/types";

export interface Format {
	prefix: string;
	suffix: string;

	/** The most decimals any value of the series has in the table, so "1.0" keeps its zero. */
	decimals: number;
}

const formatters = new Map<string, Intl.NumberFormat>();

const formatterOf = (decimals: number): Intl.NumberFormat => {
	const locale = document.documentElement.lang || undefined;
	const key = `${locale}|${decimals}`;
	const known = formatters.get(key);
	if (known) return known;

	const made = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
	formatters.set(key, made);
	return made;
};

/** The format of one series: the text around its first number, and its most decimals. */
export const formatOf = (cells: Cell[]): Format => {
	const known = cells.filter((cell) => !cell.missing);

	return {
		prefix: known[0]?.prefix ?? "",
		suffix: known[0]?.suffix ?? "",
		decimals: known.reduce((most, cell) => Math.max(most, decimalsIn(cell.number)), 0),
	};
};

/** A value as the table would write it; `decimals` for numbers that are not in the table, such as those of an axis. */
export const written = (value: number, format: Format, decimals = format.decimals): string =>
	format.prefix + formatterOf(decimals).format(value) + format.suffix;
