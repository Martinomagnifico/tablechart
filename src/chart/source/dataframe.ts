// A DataFrame of pandas or polars, as its HTML is in a notebook or a Quarto page, becomes a table with names and values.
import { LIBRARY_NAME } from "../config";
import { tableOf } from "../shared/table";

const textOf = (cell: Element | undefined): string => (cell?.textContent ?? "").trim();

const rowsOf = (table: HTMLTableElement): HTMLTableRowElement[] => Array.from(table.tBodies).flatMap((body) => Array.from(body.rows));

// Where pandas and polars leave rows or columns out.
const isCut = (text: string): boolean => text === "..." || text === "…";

// ---------------------------------------------------------------------------------------------------------------------------------

/** The table goes out of the elements around it, as a chart needs it right in its figure; what else is in them stays. */
const unwrap = (figure: HTMLElement, table: HTMLTableElement): void => {
	if (table.parentElement === figure) return;
	const wrapper = Array.from(figure.children).find((child) => child.contains(table)) as Element;

	// The styles of the DataFrame, and its size in words.
	if (table.matches(".dataframe")) for (const extra of table.parentElement?.querySelectorAll(":scope > :is(style, small, p)") ?? []) extra.remove();

	wrapper.after(table);
	if (!wrapper.textContent?.trim() && !wrapper.querySelector("img, svg, canvas")) wrapper.remove();
};

// polars has a row with the types of the columns, and texts in quotes.
const cleanTypes = (table: HTMLTableElement, head: HTMLTableSectionElement): void => {
	const types = head.rows[head.rows.length - 1];
	if (head.rows.length < 2 || types.querySelector("th")) return;
	types.remove();

	for (const cell of table.querySelectorAll("tbody td")) {
		const quoted = /^"(.*)"$/s.exec(textOf(cell));
		if (quoted) cell.textContent = quoted[1];
	}
};

// pandas has the name of the index on a row of its own, under the names of the columns.
const joinIndexName = (head: HTMLTableSectionElement): void => {
	const names = head.rows[head.rows.length - 1];
	const above = head.rows[head.rows.length - 2];
	if (!above || Array.from(names.cells).slice(1).some((cell) => textOf(cell))) return;
	above.cells[0].textContent = textOf(names.cells[0]);
	names.remove();
};

/** Whether the index only numbers the rows: it has no name, and it counts from 0, or the column after it has the names. */
const isCount = (head: HTMLTableSectionElement, rows: HTMLTableRowElement[], scatter: boolean): boolean => {
	if (textOf(head.rows[head.rows.length - 1].cells[0])) return false;
	const whole = rows.filter((row) => !isCut(textOf(row.cells[0])));
	if (!whole.length || whole.some((row) => row.cells.length < 3 || !/^\d+$/.test(textOf(row.cells[0])))) return false;
	if (whole.every((row) => Number.isNaN(Number(textOf(row.cells[1]) || "0")))) return true;
	return !scatter && whole.every((row, index) => Number(textOf(row.cells[0])) === index);
};

const warnCut = (figure: HTMLElement, head: HTMLTableSectionElement, rows: HTMLTableRowElement[]): void => {
	const cells = [...rows.map((row) => row.cells[0]), ...head.rows[head.rows.length - 1].cells];
	if (!cells.some((cell) => isCut(textOf(cell)))) return;
	console.warn(`[${LIBRARY_NAME}] This DataFrame was printed without some of its rows or columns ("..."), so the chart does not have them either. In pandas, the options display.max_rows and display.max_columns set how many are printed.`, figure);
};

const readDataFrame = (figure: HTMLElement, table: HTMLTableElement): void => {
	const head = table.tHead;
	if (!head?.rows.length) return;

	cleanTypes(table, head);
	joinIndexName(head);
	const rows = rowsOf(table);
	warnCut(figure, head, rows);
	if (isCount(head, rows, figure.dataset.chart === "scatter")) for (const row of [...head.rows, ...rows]) row.cells[0]?.remove();
};

/** Takes the table of each figure out of the elements around it, and cleans up a DataFrame. */
export const readWrappedTables = (figures: HTMLElement[]): void => {
	for (const figure of figures) {
		const table = tableOf(figure);
		if (!table) continue;
		unwrap(figure, table);
		if (table.matches(".dataframe")) readDataFrame(figure, table);
	}
};
