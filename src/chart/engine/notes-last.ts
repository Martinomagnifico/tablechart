// At a build, the annotations come after the shapes: they wait until the last shape has settled, at their own place, and a
// trend arrow or a bracket is drawn from its start to its arrowhead.
import type { Mark, Scene } from "../scene";

// How long the annotations take, as a share of the build, and the arrowheads after them, once their lines reach them.
const NOTE_TIME = 0.35;
const HEAD_TIME = 0.12;

const isDrawn = (mark: Mark): boolean => mark.kind === "segment" && mark.class.includes("tablechart-line");

const isHead = (mark: Mark): boolean => mark.kind === "segment" && !!mark.arrow;

// The edges of a cut through a bar fade in over this share of the build, once their bar has arrived, as published.
const EDGE_TIME = 0.15;

/** The start and the end of a build, with the annotations last. */
export const notesLast = (start: Scene, target: Scene): [Scene, Scene] => {
	if (!target.marks.some((mark) => mark.note)) return [start, target];

	const shapesEnd = target.marks.reduce((latest, mark) => (mark.note ? latest : Math.max(latest, (mark.delay ?? 0) + (mark.length ?? 1))), 1);
	const timed = (mark: Mark): Mark => {
		if (!mark.note) return mark;
		const bar = mark.data?.bar ? target.marks.find((one) => one.key === mark.data?.bar) : undefined;
		if (bar) return { ...mark, delay: (bar.delay ?? 0) + (bar.length ?? 1), length: EDGE_TIME };
		if (isHead(mark)) return { ...mark, delay: shapesEnd + NOTE_TIME, length: HEAD_TIME };
		return { ...mark, delay: shapesEnd, length: NOTE_TIME, ...(isDrawn(mark) ? { draw: 1, ease: "linear" } : {}) };
	};

	const end = { ...target, marks: target.marks.map(timed) };
	const notes = new Map(end.marks.filter((mark) => mark.note).map((mark) => [mark.key, mark]));
	const hidden = (mark: Mark): Mark => ({ ...mark, opacity: 0, ...(mark.kind === "text" ? { late: false } : {}), ...(mark.kind === "segment" && mark.draw !== undefined ? { draw: 0, opacity: 1 } : {}) });
	const kept = start.marks.filter((mark) => !notes.has(mark.key));
	return [{ ...start, marks: [...kept, ...[...notes.values()].map(hidden)] }, end];
};
