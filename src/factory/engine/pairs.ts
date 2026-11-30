// What moves from where to where between two scenes, for either driver.
import type { Mark, Scene, Segment } from "../scene";
import { sameMark } from "./blend";

export interface Pair {
	from: Mark;
	to: Mark;

	/** The same in both scenes: it stays the same object, so it is not written again. */
	still: boolean;

	/** By row for a line or area, else one. */
	delays: number[];

	/** How long it takes, as a share of the time of the move, and its own ease if it has one. */
	length: number;
	ease?: string;
}

// A gridline has the ends of the other gridlines across the plot: one that comes starts with the ends they had, one that goes ends with theirs.
const across = (line: Segment): boolean => line.y1 === line.y2;

const endsOf = (scene: Scene): Map<string, Segment> => {
	const ends = new Map<string, Segment>();

	for (const mark of scene.marks) {
		if (mark.kind === "segment" && mark.span && mark.opacity > 0 && !ends.has(`${mark.class}|${across(mark)}`)) ends.set(`${mark.class}|${across(mark)}`, mark);
	}

	return ends;
};

/** `line` with the ends of a line of its kind in `ends`, along its own height (or its own place, for an upright line). */
const withEndsOf = (line: Segment, ends: Map<string, Segment>): Segment => {
	const other = ends.get(`${line.class}|${across(line)}`);
	if (!other) return line;
	return across(line) ? { ...line, x1: other.x1, x2: other.x2 } : { ...line, y1: other.y1, y2: other.y2 };
};

/** What moves from where to where: a mark that is new fades in at its place, one that is gone fades out where it is. */
export const pairsOf = (start: Scene, target: Scene): Pair[] => {
	const before = new Map(start.marks.map((mark): [string, Mark] => [mark.key, mark]));
	const [endsBefore, endsAfter] = [endsOf(start), endsOf(target)];
	const faded = (mark: Mark, ends: Map<string, Segment>): Mark => (mark.kind === "segment" && mark.span ? withEndsOf({ ...mark, opacity: 0 }, ends) : { ...mark, opacity: 0 });
	const keys = new Set(target.marks.map((mark) => mark.key));
	const delaysOf = (mark: Mark) => (mark.kind === "run" ? mark.xs.map((_x, row) => mark.rowDelays?.[row] ?? mark.delay ?? 0) : [mark.delay ?? 0]);

	const moves = target.marks.map((to): Pair => {
		const from = before.get(to.key) ?? faded(to, endsBefore);
		// A mark that cannot be seen at either end, such as a left-out number, has nothing to show on the way.
		const hidden = !from.opacity && !to.opacity;
		return { from, to, still: hidden || sameMark(from, to), delays: delaysOf(to), length: to.length ?? 1, ease: to.ease };
	});

	// What goes starts at once, whatever its delay was.
	const gone = start.marks
		.filter((mark) => !keys.has(mark.key))
		.map((from): Pair => ({ from, to: faded(from, endsAfter), still: !from.opacity, delays: delaysOf(from).map(() => 0), length: 1 }));

	return [...moves, ...gone];
};
