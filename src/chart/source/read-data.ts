// The numbers of a chart, read from the table in one pass without the cells of `readTable`, so a long table reads fast.
import type { Data } from "../data";
import type { Format } from "../format";
import type { Series } from "../public-types";
import { decimalsIn } from "../shared/format";
import { bodyRowCount, tableOf } from "../shared/table";
import { firstRowValues, isPlainNumber, noteColumns, parseCellText, readSeriesFromHeads } from "./read-table";

const EMPTY_CLASSES: string[] = [];

interface Reader {
	figure: HTMLElement;
	langattribute: string | false;
	notes: Set<number> | null;
	rowCount: number;

	/** By column of values, its series, or -1 for the column with the groups. */
	seriesFor: number[];
	groupColumn: number;
	series: Series[];
	values: (number | null)[][];
	formats: Format[];

	/** By series, whether a value gave its format the text around the number. */
	formatted: boolean[];
	names: string[];
	classes: string[][];
	pinned: boolean[];
	keys?: (string | null)[];
	rowGroups?: string[];
}

// ---------------------------------------------------------------------------------------------------------------------------------

const emptyValues = (rowCount: number): (number | null)[] => new Array<number | null>(rowCount).fill(null);

const plainFormat = (): Format => ({ prefix: "", suffix: "", decimals: 0 });

const addSeries = (reader: Reader, one: Series): void => {
	reader.seriesFor.push(reader.series.length);
	reader.series.push(one);
	reader.values.push(emptyValues(reader.rowCount));
	reader.formats.push(plainFormat());
	reader.formatted.push(false);
};

const readerOf = (figure: HTMLElement, langattribute: string | false): Reader => {
	const table = tableOf(figure);
	const notes = noteColumns(figure);
	const rowCount = bodyRowCount(table);
	const all = readSeriesFromHeads(figure, firstRowValues(figure), langattribute);
	const groupColumn = all.findIndex((one) => one.group);

	const reader: Reader = {
		figure,
		langattribute,
		notes: notes.length ? new Set(notes) : null,
		rowCount,
		seriesFor: [],
		groupColumn,
		series: [],
		values: [],
		formats: [],
		formatted: [],
		names: new Array<string>(rowCount),
		classes: new Array<string[]>(rowCount),
		pinned: new Array<boolean>(rowCount),
		keys: langattribute ? new Array<string | null>(rowCount) : undefined,
		rowGroups: groupColumn >= 0 ? new Array<string>(rowCount) : undefined,
	};

	all.forEach((one, column) => (column === groupColumn ? reader.seriesFor.push(-1) : addSeries(reader, one)));
	return reader;
};

/** A row with more cells than the first one adds series for them. */
const growTo = (reader: Reader, columns: number): void => {
	const all = readSeriesFromHeads(reader.figure, columns, reader.langattribute);
	for (let column = reader.seriesFor.length; column < all.length; column++) addSeries(reader, all[column]);
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** A number with its format: the text around the first number of a series, and the most decimals. */
const readValue = (reader: Reader, raw: string, series: number, row: number): void => {
	const cell = isPlainNumber(raw) ? null : parseCellText(raw);
	if (cell?.missing) return;

	reader.values[series][row] = cell ? cell.value : Number(raw);
	const format = reader.formats[series];

	if (!reader.formatted[series]) {
		reader.formatted[series] = true;
		if (cell) Object.assign(format, { prefix: cell.prefix, suffix: cell.suffix });
	}

	format.decimals = Math.max(format.decimals, decimalsIn(cell ? cell.number : raw));
};

const readCell = (reader: Reader, td: Element, column: number, row: number): void => {
	if (column >= reader.seriesFor.length) growTo(reader, column + 1);
	const raw = (td.textContent || "").trim();

	if (column === reader.groupColumn) {
		if (reader.rowGroups) reader.rowGroups[row] = raw;
		return;
	}

	readValue(reader, raw, reader.seriesFor[column], row);
};

/** The name of a row (its short one, if it has one), its classes, whether it always shows its value, and its translation key. */
const nameRow = (reader: Reader, tr: HTMLTableRowElement, th: Element | null, row: number): void => {
	const short = th?.getAttribute("data-short") || null;
	reader.names[row] = short ?? (th?.textContent || "").trim();
	reader.classes[row] = tr.className ? Array.from(tr.classList) : EMPTY_CLASSES;
	reader.pinned[row] = tr.getAttribute("data-value") === "show";

	if (!reader.keys || !reader.langattribute) return;
	const key = th?.getAttribute(reader.langattribute) || null;
	reader.keys[row] = key && short ? `${key}-short` : key;
};

const readRow = (reader: Reader, tr: HTMLTableRowElement, row: number): void => {
	let th: Element | null = null;
	let cell = 0;
	let column = 0;

	for (let child = tr.firstElementChild; child; child = child.nextElementSibling) {
		if (child.tagName === "TH") th ??= child;
		if (child.tagName !== "TD") continue;
		if (!reader.notes?.has(cell)) readCell(reader, child, column++, row);
		cell++;
	}

	nameRow(reader, tr, th, row);
};

// ---------------------------------------------------------------------------------------------------------------------------------

export const readData = (figure: HTMLElement, langattribute: string | false = false): Data => {
	const reader = readerOf(figure, langattribute);
	let row = 0;

	for (const body of Array.from(tableOf(figure)?.tBodies ?? [])) {
		for (const tr of Array.from(body.rows)) readRow(reader, tr, row++);
	}

	const { names, series, values, formats, classes, rowGroups, pinned, keys } = reader;
	const data: Data = { names, series, values, formats, classes, rowGroups, pinned };
	return langattribute ? { ...data, keys, keyAttribute: langattribute } : data;
};
