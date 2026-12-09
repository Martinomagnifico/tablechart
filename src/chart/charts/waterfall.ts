// A waterfall: columns from the running total, totals from the baseline, and a dotted line from each column to the next, as published.
import { type Ask, type Data, levelsOf } from "../data";
import type { Box, Mark, Scene, Segment } from "../scene";
import { barScene } from "./bars";
import { valueAreas } from "../annotations/marks";
import { crosses } from "../annotations/clear-inside";

/** The box of each row, by the row; a row has one, in the series of its kind. */
const boxesByRow = (scene: Scene): Map<number, Box> =>
	new Map(scene.marks.flatMap((mark) => (mark.kind === "box" && mark.key.startsWith("bar|") ? [[mark.row, mark] as const] : [])));

/** From the end of each column to the next column, under the columns; until both are there it has no length, so it grows from the left. */
// Without length it is hidden too, as its round end would show as a dot.
const connectorsOf = (scene: Scene, data: Data, ask: Ask): Segment[] => {
	const boxes = boxesByRow(scene);
	const waits = (row: number) => ask.empty || !!ask.waiting?.(0, row);
	// Where a column ends: its top if it rises, its foot if it falls.
	const levels = levelsOf(data, { ...ask, empty: false, waiting: undefined });
	const falls = (row: number) => levels.some((level) => level[row].to < level[row].from);
	const endOf = (box: Box, row: number): number => (falls(row) ? box.y + box.height : box.y);

	return data.names.slice(0, -1).flatMap((_name, row): Segment[] => {
		const [box, next] = [boxes.get(row), boxes.get(row + 1)];
		if (!box || !next) return [];
		const level = endOf(box, row);
		const shown = !waits(row) && !waits(row + 1);
		const x1 = box.x + box.width;
		return [{ kind: "segment", key: `connector|${row}`, class: "tablechart-connector", style: "", row: row + 1, opacity: shown ? 1 : 0, x1, y1: level, x2: shown ? next.x : x1, y2: level }];
	});
};

/**
 * A halo on a number where the baseline or a connector goes through it, as on a step across zero: outside its column in the
 * background colour, inside it in the colour of the column, as on a pattern.
 */
const haloed = (marks: Mark[], layer: Element, halos: boolean): Mark[] => {
	const lines = marks.filter((mark): mark is Segment => mark.kind === "segment" && (mark.key === "rule" || mark.key.startsWith("connector|")) && mark.opacity > 0);
	const areas = valueAreas({ width: 0, height: 0, marks }, layer);

	return marks.map((mark) => {
		const area = mark.kind === "text" ? areas.get(mark.key) : undefined;
		if (!halos || mark.kind !== "text" || !area || !lines.some((line) => crosses(area, line))) return mark;
		return mark.data?.place === "inside" ? { ...mark, data: { ...mark.data, "on-pattern": "" } } : { ...mark, halo: 1 };
	});
};

export const waterfallScene = (data: Data, ask: Ask, layer: Element): Scene => {
	const scene = barScene(data, ask, layer, false);
	const connectors = connectorsOf(scene, data, ask);
	const first = scene.marks.findIndex((mark) => mark.key.startsWith("bar|"));
	const marks: Mark[] = [...scene.marks.slice(0, first), ...connectors, ...scene.marks.slice(first)];
	return { ...scene, marks: haloed(marks, layer, ask.halos ?? true) };
};
