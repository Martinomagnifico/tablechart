// The notes of a figure, read once: each cell with text in a column whose header has `data-note`, and each `data-annotation="note"`.
import { noteCell, noteColumns, readTable } from "../../js/build/read-table";
import { labelMarkup } from "./label-markup";

export interface NoteSpec {
	/** The row it is at, from 0. */
	row: number;

	/** The note as markup (`label-markup.ts`). */
	text: string;

	/** The classes of the annotation, which its line and label get too, such as for a colour of its own. */
	classes: string;
}

const tidy = (text: string | null): string => (text ?? "").trim().replace(/\s+/g, " ");

/** The notes of a figure, those of the table first. */
export const notesOf = (figure: HTMLElement): NoteSpec[] => {
	const written = Array.from(figure.querySelectorAll<HTMLElement>(':scope > .chart-annotations > [data-annotation="note"]'));
	// Without notes, a long table is not read again.
	if (!written.length && !noteColumns(figure).length) return [];
	const rows = readTable(figure, false);
	const inTable = rows.flatMap((row, index): NoteSpec[] => {
		const cell = row.note ? noteCell(figure, index) : null;
		const text = cell ? labelMarkup(cell) : "";
		return text ? [{ row: index, text, classes: "" }] : [];
	});
	const asked = written.flatMap((spec): NoteSpec[] => {
		const text = labelMarkup(spec);
		if (!text) return [];

		// `data-row` is the row, from 1, or its name.
		const wanted = tidy(spec.getAttribute("data-row"));
		const row = /^\d+$/.test(wanted) ? Number(wanted) - 1 : rows.findIndex((one) => one.label === wanted);

		if (row < 0 || row >= rows.length) {
			console.warn(`[tablechart] A note is for row "${wanted}", which is not there.`);
			return [];
		}

		return [{ row, text, classes: spec.className }];
	});

	return [...inTable, ...asked];
};
