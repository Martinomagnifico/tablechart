// What a trend arrow or a bracket keeps clear of: the bars, points, numbers and labels that are shown, as boxes on the screen.
import { textHeight, textWidth } from "../measure";
import type { Mark, Scene, Text } from "../scene";
import { labelSize } from "../measure";
import type { Area } from "./label-place";
import type { Outward } from "./outward";

const KEPT_CLEAR = ["tablechart-value", "tablechart-badge", "tablechart-caption"];

/** The box of a text that is shown, with its own size. */
export const textBox = (text: Text, layer: Element): Area => {
	const kind = KEPT_CLEAR.find((name) => text.class.includes(name)) ?? "tablechart-value";
	const [width, height] = kind === "tablechart-badge" ? labelSize(text.text, layer) : [textWidth(text.text, layer, kind) * (text.fit ?? 1), textHeight(layer, kind) * (text.fit ?? 1)];
	return [text.x - width / 2, text.y - height / 2, width, height];
};

const boxOf = (mark: Mark, layer: Element): Area | null => {
	if (mark.opacity <= 0 || mark.into) return null;
	if (mark.kind === "box") return mark.width > 0 && mark.height > 0 ? [mark.x, mark.y, mark.width, mark.height] : null;
	if (mark.kind === "point") return [mark.x - mark.size, mark.y - mark.size, 2 * mark.size, 2 * mark.size];
	if (mark.kind === "text" && KEPT_CLEAR.some((name) => mark.class.includes(name))) return textBox(mark, layer);
	return null;
};

/** The boxes of the marks shown in a scene that an annotation keeps clear of. */
export const obstaclesOf = (scene: Scene, layer: Element): Area[] => scene.marks.flatMap((mark) => {
	const box = boxOf(mark, layer);
	return box ? [box] : [];
});

/** Where along the names a row of a series is: the middle of its bar or its point; null if it is not shown. */
export const alongOf = (scene: Scene, outward: Outward, series: number, row: number): number | null => {
	const shown = (mark: Mark) => mark.opacity > 0 && !mark.into;
	const own = scene.marks.find((mark) => shown(mark) && (mark.key === `bar|${series}|${row}` || mark.key === `point|${series}|${row}`));
	const any = own ?? scene.marks.find((mark) => shown(mark) && mark.kind === "box" && mark.source?.row === row);
	if (!any || (any.kind !== "box" && any.kind !== "point")) return null;

	const [x, y] = any.kind === "box" ? [any.x + any.width / 2, any.y + any.height / 2] : [any.x, any.y];
	return outward.across ? y : x;
};
