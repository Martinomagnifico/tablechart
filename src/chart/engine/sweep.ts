// The sweep of a line or area chart, as in the published library: the lines are revealed from left to right at an even speed,
// each point and number fades in as a line reaches its row, and the areas fade in over the whole sweep.
import type { Mark, Scene } from "../scene";
import type { SweepTime } from "../timing";

// A point and a number follow their row this share of the element time later, so they come just after the line.
export const POINT_LAG = 0.048;
export const NUMBER_LAG = 0.096;

const kindOf = (mark: Mark): "line" | "area" | "point" | "number" | "name" | null => {
	if (mark.kind === "run" && !mark.frame) return mark.bottoms ? "area" : "line";
	if (mark.kind === "point") return "point";
	if (mark.kind === "text" && mark.frame) return mark.key.startsWith("name|") ? "name" : null;
	return mark.kind === "text" ? "number" : null;
};

/** The build of `target` as a sweep, from `start`: the times of its marks, and where each starts. */
export const sweepOf = (start: Scene, target: Scene, time: SweepTime): [Scene, Scene] => {
	const rows = target.marks.reduce((most, mark) => Math.max(most, mark.row + 1), 1);
	const across = Math.max(rows - 1, 1) * (time.stagger / time.duration);
	const fade = time.fade / time.duration;
	const at = (row: number) => row * (time.stagger / time.duration);

	const timed = target.marks.map((mark): Mark => {
		const kind = kindOf(mark);
		if (kind === "line" || kind === "area") return { ...mark, length: across, ease: "linear" };
		if (kind === "point" || kind === "name") return { ...mark, delay: at(mark.row) + POINT_LAG, length: fade, ease: "ease" };
		if (kind === "number") return { ...mark, delay: at(mark.row) + NUMBER_LAG, length: fade, ease: "ease" };
		return mark;
	});

	// Each mark starts at its end: a line not shown yet, everything else faded out.
	const ends = new Map(target.marks.map((mark): [string, Mark] => [mark.key, mark]));

	const begun = start.marks.map((mark): Mark => {
		const end = ends.get(mark.key);
		const kind = end && kindOf(end);
		// A name starts as the empty scene has it: there, or not yet with `data-chart-names-entrance="in-sequence"`.
		if (!end || !kind || kind === "name") return mark;
		if (end.kind === "run" && kind === "line") return { ...end, reveal: 0 };
		return { ...end, opacity: 0 };
	});

	return [{ ...start, marks: begun }, { ...target, marks: timed }];
};
