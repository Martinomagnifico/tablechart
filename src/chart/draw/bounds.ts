// The box around marks, in pixels of the chart.
import type { Area } from "../interaction/rows";
import type { Mark, Text } from "../scene";

const NONE: Area = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };

const boxOf = (mark: Mark, sizeOf: (text: Text) => [number, number]): Area | null => {
	if (mark.kind === "box") return { left: mark.x, top: mark.y, right: mark.x + mark.width, bottom: mark.y + mark.height };
	if (mark.kind === "point") return { left: mark.x - mark.size, top: mark.y - mark.size, right: mark.x + mark.size, bottom: mark.y + mark.size };
	if (mark.kind === "segment") return { left: Math.min(mark.x1, mark.x2), top: Math.min(mark.y1, mark.y2), right: Math.max(mark.x1, mark.x2), bottom: Math.max(mark.y1, mark.y2) };
	if (mark.kind !== "text") return null;

	const [width, height] = sizeOf(mark);
	return { left: mark.x - width / 2, top: mark.y - height / 2, right: mark.x + width / 2, bottom: mark.y + height / 2 };
};

/** The box around `marks`; with none, a box with no size that every other box widens. */
export const boundsOf = (marks: Mark[], sizeOf: (text: Text) => [number, number] = () => [0, 0]): Area =>
	marks.reduce((bounds, mark) => {
		const box = boxOf(mark, sizeOf);
		if (!box) return bounds;
		return { left: Math.min(bounds.left, box.left), top: Math.min(bounds.top, box.top), right: Math.max(bounds.right, box.right), bottom: Math.max(bounds.bottom, box.bottom) };
	}, NONE);
