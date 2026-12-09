// The rows of a scene for a tooltip: which row is at a place in the plot, and the box of its marks there.
import type { Arc, Mark, Run, Scene } from "../scene";

/** A box in pixels of the plot. */
export interface Area {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

// A point of a line, as a box this many pixels wide, so the tooltip keeps clear of its marker.
const POINT_SIZE = 8;

const shows = (mark: Mark): boolean => mark.opacity > 0 && !mark.into && mark.source?.series !== undefined;

// The lines and areas whose rows are the rows of the table, not groups of rows as on a large table.
const runsOf = (scene: Scene, rows: number): Run[] => scene.marks.filter((mark): mark is Run => mark.kind === "run" && shows(mark) && mark.xs.length === rows);

/** The boxes in the plot of the marks of each row that can be seen: its columns or bars, and its points on each line. */
const areasOf = (scene: Scene, rows: number): Map<number, Area[]> => {
	const areas = new Map<number, Area[]>();

	const add = (row: number, area: Area) => {
		const known = areas.get(row) ?? [];
		known.push(area);
		areas.set(row, known);
	};

	for (const mark of scene.marks) {
		if (!shows(mark) || mark.source?.row === undefined) continue;
		if (mark.kind === "box") add(mark.source.row, { left: mark.x, top: mark.y, right: mark.x + mark.width, bottom: mark.y + mark.height });
		if (mark.kind === "point") add(mark.source.row, { left: mark.x - mark.size, top: mark.y - mark.size, right: mark.x + mark.size, bottom: mark.y + mark.size });
	}

	for (const run of runsOf(scene, rows)) {
		for (const [row, x] of run.xs.entries()) {
			if (run.gaps[row]) continue;
			const y = run.tops[row];
			add(row, { left: x - POINT_SIZE / 2, top: y - POINT_SIZE / 2, right: x + POINT_SIZE / 2, bottom: y + POINT_SIZE / 2 });
		}
	}

	return areas;
};

const union = (areas: Area[]): Area => ({
	left: Math.min(...areas.map((area) => area.left)),
	top: Math.min(...areas.map((area) => area.top)),
	right: Math.max(...areas.map((area) => area.right)),
	bottom: Math.max(...areas.map((area) => area.bottom)),
});

// ---------------------------------------------------------------------------------------------------------------------------------

/** For each row that shows, the box around its marks. */
export const rowAreas = (scene: Scene, rows: number): Map<number, Area> => new Map([...areasOf(scene, rows)].map(([row, areas]) => [row, union(areas)]));

/**
 * The row nearest to (x, y) along the names, such as across a column chart and down a bar chart; null outside the plot.
 * `across`: the values go across, so the rows are one under the other.
 */
export const rowAt = (areas: Map<number, Area>, scene: Scene, x: number, y: number, across: boolean): number | null => {
	const plot = scene.plot ?? { left: 0, top: 0, right: scene.width, bottom: scene.height };
	if (x < plot.left || x > plot.right || y < plot.top || y > plot.bottom) return null;

	const along = across ? y : x;
	let nearest: number | null = null;
	let distance = Number.POSITIVE_INFINITY;

	for (const [row, area] of areas) {
		const middle = across ? (area.top + area.bottom) / 2 : (area.left + area.right) / 2;
		const away = Math.abs(middle - along);

		if (away < distance) {
			distance = away;
			nearest = row;
		}
	}

	return nearest;
};

/** The series and height of each line and area that shows at `row`, from the top down, such as for the line across of a crosshair. */
export const heightsAt = (scene: Scene, rows: number, row: number): [number, number][] =>
	[...new Map(runsOf(scene, rows).flatMap((run): [number, number][] => (run.gaps[row] ? [] : [[run.source?.series ?? 0, run.tops[row]]])))].sort(
		(one, other) => one[1] - other[1]
	);

/** The rows that show, in their order along the names. */
export const rowOrder = (areas: Map<number, Area>, across: boolean): number[] => {
	const middle = (area: Area) => (across ? area.top + area.bottom : area.left + area.right);
	return [...areas].sort((one, other) => middle(one[1]) - middle(other[1])).map(([row]) => row);
};

// ---------------------------------------------------------------------------------------------------------------------------------

const TURN = 2 * Math.PI;

// Around a slice, this many pixels also count as on it, so a gap or the edge is not a place without a slice.
const SLICE_REACH = 8;

const slicesOf = (scene: Scene): Arc[] => scene.marks.filter((mark): mark is Arc => mark.kind === "arc" && mark.key.startsWith("slice|") && mark.span > 0);

/** For each slice that shows, a small box at the middle of its outer edge, where a tooltip goes; in the order of the slices. */
export const sliceAreas = (scene: Scene): Map<number, Area> =>
	new Map(
		slicesOf(scene).map((slice): [number, Area] => {
			const middle = slice.start + slice.span / 2;
			const [x, y] = [slice.cx + Math.sin(middle) * slice.outer, slice.cy - Math.cos(middle) * slice.outer];
			return [slice.source?.series ?? 0, { left: x - POINT_SIZE / 2, top: y - POINT_SIZE / 2, right: x + POINT_SIZE / 2, bottom: y + POINT_SIZE / 2 }];
		})
	);

/** The slice under (x, y), by its angle round the middle and its distance from it; null off the ring. */
export const sliceAt = (scene: Scene, x: number, y: number): number | null => {
	for (const slice of slicesOf(scene)) {
		const distance = Math.hypot(x - slice.cx, y - slice.cy);
		if (distance > slice.outer + SLICE_REACH || distance < slice.inner - SLICE_REACH) continue;
		const angle = (Math.atan2(x - slice.cx, slice.cy - y) + TURN) % TURN;
		if ((((angle - slice.start) % TURN) + TURN) % TURN <= slice.span) return slice.source?.series ?? null;
	}

	return null;
};
