// The rows of a polar chart for a tooltip: the category whose spoke is nearest by angle, and a box at its farthest marker or wedge.
import type { Area } from "../../interaction/rows";
import type { Scene, Segment } from "../../scene";
import { TURN } from "./circle";

// Beyond the circle, this many pixels also count as on it.
const REACH = 16;

// The box of a marker or wedge for a tooltip, in pixels.
const SIZE = 8;

const spokesOf = (scene: Scene): Segment[] => scene.marks.filter((mark): mark is Segment => mark.kind === "segment" && mark.key.startsWith("spoke|"));

const angleOf = (spoke: Segment, x: number, y: number): number => (Math.atan2(x - spoke.x1, spoke.y1 - y) + TURN) % TURN;

/** The category nearest to (x, y) by angle; null outside the circle. */
export const polarRowAt = (scene: Scene, x: number, y: number): number | null => {
	const spokes = spokesOf(scene);
	if (!spokes.length) return null;
	const [first] = spokes;
	const radius = Math.hypot(first.x2 - first.x1, first.y2 - first.y1);
	if (Math.hypot(x - first.x1, y - first.y1) > radius + REACH) return null;
	const share = angleOf(first, x, y) / TURN;
	return Math.round(share * spokes.length) % spokes.length;
};

/** For each category with a marker or wedge that shows, a small box at the one farthest from the middle. */
export const polarAreas = (scene: Scene): Map<number, Area> => {
	const [spoke] = spokesOf(scene);
	const areas = new Map<number, Area>();
	const far = new Map<number, number>();
	if (!spoke) return areas;

	const add = (row: number, x: number, y: number) => {
		const distance = Math.hypot(x - spoke.x1, y - spoke.y1);
		if ((far.get(row) ?? -1) >= distance) return;
		far.set(row, distance);
		areas.set(row, { left: x - SIZE / 2, top: y - SIZE / 2, right: x + SIZE / 2, bottom: y + SIZE / 2 });
	};

	for (const mark of scene.marks) {
		if (mark.opacity <= 0 || mark.source?.series === undefined) continue;

		// A line has its rows also where its markers are left out for lack of room.
		if (mark.kind === "run" && mark.polar && !mark.bottoms) {
			mark.xs.forEach((angle, row) => mark.gaps[row] || add(row, spoke.x1 + Math.sin(angle) * mark.tops[row], spoke.y1 - Math.cos(angle) * mark.tops[row]));
		}

		if (mark.kind !== "arc" || mark.source.row === undefined) continue;
		const middle = mark.start + mark.span / 2;
		add(mark.source.row, mark.cx + Math.sin(middle) * mark.outer, mark.cy - Math.cos(middle) * mark.outer);
	}

	return new Map([...areas].sort(([one], [other]) => one - other));
};
