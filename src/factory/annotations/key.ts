// The key under the chart, for labels that have no room on it: per line a short piece of it in its look, and its label.
import type { Segment, Text } from "../scene";
import { textHeight, textWidth } from "../measure";

export interface KeyEntry {
	index: number;
	text: string;
	look: string;
	classes: string;

	/** The text whose width keeps its place, with the text in square brackets, so the key does not change as lines meet and part. */
	room: string;

	/** A line that joins another: its place is kept, empty. */
	hidden: boolean;
}

// The piece of line, the space after it and between entries, and above the key, in pixels.
const PIECE = 24;
const AFTER = 6;
const BETWEEN = 16;
const ABOVE = 8;

/** The marks of the key from `top`, centred and on as many lines as it needs within `width`, and how high it is. */
export const keyMarks = (entries: KeyEntry[], top: number, width: number, layer: Element, opacity: number): { marks: (Segment | Text)[]; height: number } => {
	if (!entries.length) return { marks: [], height: 0 };

	const line = textHeight(layer, "tablechart-badge") * 1.3;
	const sized = entries.map((entry) => ({ ...entry, width: PIECE + AFTER + textWidth(entry.room, layer, "tablechart-badge") }));
	const rows: (typeof sized)[] = [[]];

	for (const entry of sized) {
		const row = rows[rows.length - 1];
		const used = row.reduce((sum, one) => sum + one.width + BETWEEN, 0);
		if (row.length && used + entry.width > width) rows.push([entry]);
		else row.push(entry);
	}

	const marks = rows.flatMap((row, number) => {
		const y = top + ABOVE + line * (number + 0.5);
		let x = (width - (row.reduce((sum, one) => sum + one.width, 0) + BETWEEN * (row.length - 1))) / 2;

		return row.flatMap((entry): (Segment | Text)[] => {
			const start = x;
			x += entry.width + BETWEEN;
			const textWide = textWidth(entry.text, layer, "tablechart-badge");
			const shown = entry.hidden ? 0 : opacity;
			return [
				{ kind: "segment", key: `reference-key|${entry.index}`, class: `tablechart-reference ${entry.classes}`.trim(), style: "", row: 0, opacity: shown, data: { line: entry.look }, x1: start, y1: y, x2: start + PIECE, y2: y },
				{ kind: "text", key: `reference-label|${entry.index}`, class: `tablechart-badge ${entry.classes}`.trim(), data: { kind: "reference", key: "" }, style: "", row: 0, opacity: shown, x: start + PIECE + AFTER + textWide / 2, y, text: entry.text },
			];
		});
	});

	return { marks, height: ABOVE + line * rows.length };
};
