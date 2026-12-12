// The marks of annotations, and what they do to the numbers of a scene, for reference lines, notes, trends and brackets alike.
import { textHeight, textWidth } from "../measure";
import { isInside, type Mark, type Scene, type Segment, type Text } from "../scene";
import { clearOfLines, crosses } from "./clear-inside";
import type { Area } from "./label-place";

/** What every mark of an annotation has: the rest is the same for all of them. */
type Own = Pick<Mark, "key" | "class" | "opacity"> & Partial<Pick<Mark, "row" | "data" | "frame">>;

/** A line from one point to another. */
export const segmentOf = (own: Own, [x1, y1, x2, y2]: number[]): Segment => ({ kind: "segment", style: "", row: 0, ...own, x1, y1, x2, y2 });

/** A text in the middle of its box; `late` while the chart is empty, so it comes in after the build. */
export const textIn = (own: Own, text: string, [left, top, width, height]: Area, late = false): Text => ({
	kind: "text",
	style: "",
	row: 0,
	...own,
	late: late || undefined,
	x: left + width / 2,
	y: top + height / 2,
	text,
	markup: true,
});

const isValue = (mark: Mark): mark is Text =>
	mark.kind === "text" && (mark.class.includes("tablechart-value") || (mark.class.includes("tablechart-name") && !mark.frame)) && mark.opacity > 0;

/** The boxes of the numbers that a scene shows, by key. */
export const valueAreas = (scene: Scene, layer: Element): Map<string, Area> =>
	new Map(
		scene.marks.filter(isValue).map((text): [string, Area] => {
			const [width, height] = [textWidth(text.text, layer, text.class) * (text.fit ?? 1), textHeight(layer, text.class) * (text.fit ?? 1)];
			return [text.key, [text.x - width / 2, text.y - height / 2, width, height]];
		}),
	);

/**
 * The marks with the numbers in `hidden` left out, and a halo on each number that a shown line goes through, so the line seems to
 * stop before it and go on after it. Inside a part, a number moves clear of the line instead, where it has room.
 */
export const clearValues = (marks: Mark[], values: Map<string, Area>, hidden: Set<string>, lines: Segment[]): Mark[] => {
	const shown = lines.filter((line) => line.opacity > 0);

	return marks.map((mark) => {
		const area = mark.kind === "text" ? values.get(mark.key) : undefined;
		if (mark.kind !== "text" || !area) return mark;
		if (hidden.has(mark.key)) return { ...mark, opacity: 0 };
		if (isInside(mark) && mark.clip) return clearOfLines(mark, area, shown);
		return shown.some((line) => crosses(area, line)) ? { ...mark, halo: 1 } : mark;
	});
};

/** The marks with `lines` under the points, so a small point on a line stays visible; else under the texts. */
export const underPoints = (marks: Mark[], lines: Mark[]): Mark[] => {
	const firstPoint = marks.findIndex((mark) => mark.kind === "point" || mark.class.includes("tablechart-halo"));
	const at = firstPoint < 0 ? marks.findIndex((mark) => mark.kind === "text") : firstPoint;
	return at < 0 ? [...marks, ...lines] : [...marks.slice(0, at), ...lines, ...marks.slice(at)];
};
