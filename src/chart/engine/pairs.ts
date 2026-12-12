// What moves from where to where between two scenes.
import type { Mark, Scene, Segment } from "../scene";
import { sameMark } from "./blend";

export interface Pair {
	from: Mark;
	to: Mark;

	/** The same in both scenes: it stays the same object, so it is not written again. */
	still: boolean;

	delay: number;

	/** How long it takes, as a share of the time of the move, and its own ease if it has one. */
	length: number;
	ease?: string;
}

// A gridline has the ends of the other gridlines across the plot: one that comes starts with the ends they had, one that goes ends with theirs.
const across = (line: Segment): boolean => line.y1 === line.y2;

// A tick of an axis has the ends of the other ticks of its side in the same way.
const kindOf = (line: Segment): string => (line.tick !== undefined ? `tick|${line.tick}` : `${line.class}|${across(line)}`);

const followsOthers = (mark: Mark): mark is Segment => mark.kind === "segment" && (!!mark.span || mark.tick !== undefined);

const endsOf = (scene: Scene): Map<string, Segment> => {
	const ends = new Map<string, Segment>();

	for (const mark of scene.marks) {
		if (followsOthers(mark) && mark.opacity > 0 && !ends.has(kindOf(mark))) ends.set(kindOf(mark), mark);
	}

	return ends;
};

/** `line` with the ends of a line of its kind in `ends`, along its own height (or its own place, for an upright line). */
const withEndsOf = (line: Segment, ends: Map<string, Segment>): Segment => {
	const other = ends.get(kindOf(line));
	if (!other) return line;
	return across(line) ? { ...line, x1: other.x1, x2: other.x2 } : { ...line, y1: other.y1, y2: other.y2 };
};

/**
 * A gridline at the place of its value on the scale of `scene`, within the plot, so at a new scale all lines move together, closer or
 * further apart, and none goes over another.
 */
const onScaleOf = (line: Segment, scene: Scene): Segment => {
	if (line.level === undefined || !scene.value || !scene.plot) return line;
	const { top, bottom, left, right } = scene.plot;
	const place = across(line) && scene.value.atY ? scene.value.atY(line.level) : scene.value.atOf(0)(line.level);
	if (!Number.isFinite(place)) return line;
	if (across(line)) return { ...line, y1: Math.min(Math.max(place, top), bottom), y2: Math.min(Math.max(place, top), bottom) };
	return { ...line, x1: Math.min(Math.max(place, left), right), x2: Math.min(Math.max(place, left), right) };
};

/** What moves from where to where: a mark that is new fades in at its place, one that is gone fades out where it is. */
export const pairsOf = (start: Scene, target: Scene): Pair[] => {
	const before = new Map(start.marks.map((mark): [string, Mark] => [mark.key, mark]));
	const [endsBefore, endsAfter] = [endsOf(start), endsOf(target)];
	const faded = (mark: Mark, ends: Map<string, Segment>, scene: Scene): Mark =>
		followsOthers(mark) ? onScaleOf(withEndsOf({ ...mark, opacity: 0 }, ends), scene) : { ...mark, opacity: 0 };
	const keys = new Set(target.marks.map((mark) => mark.key));

	const moves = target.marks.map((to): Pair => {
		const from = before.get(to.key) ?? faded(to, endsBefore, start);
		// A mark that cannot be seen at either end, such as a left-out number, has nothing to show on the way.
		const hidden = !from.opacity && !to.opacity;
		return { from, to, still: hidden || sameMark(from, to), delay: to.delay ?? 0, length: to.length ?? 1, ease: to.ease };
	});

	// What goes starts at once, whatever its delay was.
	const gone = start.marks
		.filter((mark) => !keys.has(mark.key))
		.map((from): Pair => ({ from, to: faded(from, endsAfter, target), still: !from.opacity, delay: 0, length: 1 }));

	return [...moves, ...gone];
};
