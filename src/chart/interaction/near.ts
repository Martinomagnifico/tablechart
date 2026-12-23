// The point, column or wedge of a row nearest the pointer, such as on a radar chart: its series, how far it is, and its box for the tooltip.
import type { Arc, Box, Mark, Point, Run, Scene } from "../scene";
import type { Area } from "./rows";

// A marker counts as this many pixels wide for the tooltip, as in rows.ts.
const POINT_SIZE = 8;

export interface Near {
	series: number;
	distance: number;
	area: Area;
}

const TURN = 2 * Math.PI;

const boxNear = (box: Box, x: number, y: number): Near => ({
	series: box.source?.series ?? 0,
	distance: Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height)),
	area: { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height },
});

const pointNear = (point: Point, x: number, y: number): Near => ({
	series: point.source?.series ?? 0,
	distance: Math.max(Math.hypot(x - point.x, y - point.y) - point.size, 0),
	area: { left: point.x - POINT_SIZE / 2, top: point.y - POINT_SIZE / 2, right: point.x + POINT_SIZE / 2, bottom: point.y + POINT_SIZE / 2 },
});

/** A wedge: no distance inside it, else the distance to the middle of its outer edge; the tooltip goes there. */
const arcNear = (arc: Arc, x: number, y: number): Near => {
	const middle = arc.start + arc.span / 2;
	const [edgeX, edgeY] = [arc.cx + Math.sin(middle) * arc.outer, arc.cy - Math.cos(middle) * arc.outer];
	const radius = Math.hypot(x - arc.cx, y - arc.cy);
	const angle = (Math.atan2(x - arc.cx, arc.cy - y) + TURN) % TURN;
	const inside = radius >= arc.inner && radius <= arc.outer && (((angle - arc.start) % TURN) + TURN) % TURN <= arc.span;
	const area = { left: edgeX - POINT_SIZE / 2, top: edgeY - POINT_SIZE / 2, right: edgeX + POINT_SIZE / 2, bottom: edgeY + POINT_SIZE / 2 };
	return { series: arc.source?.series ?? 0, distance: inside ? 0 : Math.hypot(x - edgeX, y - edgeY), area };
};

/** A point without a marker still counts where its line shows. */
const counts = (mark: Mark, lines: Map<number, Run>, row: number): boolean => {
	if (mark.into || mark.source?.series === undefined || mark.source.row !== row) return false;
	if (mark.opacity > 0) return true;
	const line = mark.kind === "point" ? lines.get(mark.source.series) : undefined;
	return !!line && line.opacity > 0 && !line.gaps[row];
};

const nearOf = (mark: Mark, x: number, y: number): Near | null => {
	if (mark.kind === "point") return pointNear(mark, x, y);
	if (mark.kind === "box") return boxNear(mark, x, y);
	if (mark.kind === "arc" && mark.key.startsWith("bar|")) return arcNear(mark, x, y);
	return null;
};

/** The point, column or wedge of `row` nearest to (x, y); null if the row has none. */
export const nearestIn = (scene: Scene, row: number, x: number, y: number): Near | null => {
	const lines = new Map(scene.marks.flatMap((mark): [number, Run][] => (mark.kind === "run" && mark.key.startsWith("line|") ? [[mark.source?.series ?? 0, mark]] : [])));
	let nearest: Near | null = null;

	for (const mark of scene.marks) {
		const near = counts(mark, lines, row) ? nearOf(mark, x, y) : null;
		if (near && (!nearest || near.distance < nearest.distance)) nearest = near;
	}

	return nearest;
};
