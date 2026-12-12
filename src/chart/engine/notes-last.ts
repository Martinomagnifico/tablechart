// At a build, the annotations come after the shapes: they wait until the last shape has settled, at their own place, and a
// trend arrow or a bracket is drawn from its start to its arrowhead.
import type { Box, Mark, Scene } from "../scene";
import { cutTiming } from "./cut-build";

// How long the annotations take, as a share of the build, and the arrowheads after them, once their lines reach them.
const NOTE_TIME = 0.35;
const HEAD_TIME = 0.12;

const isDrawn = (mark: Mark): boolean => mark.kind === "segment" && mark.class.includes("tablechart-line");

const isHead = (mark: Mark): boolean => mark.kind === "segment" && !!mark.arrow;

const boxIn = (scene: Scene, key: string): Box | undefined => {
	const found = scene.marks.find((one) => one.key === key);
	return found?.kind === "box" ? found : undefined;
};

/** The start and the end of a build, with the annotations last, and break edges timed to when their bar crosses them. */
export const notesLast = (start: Scene, target: Scene, ease = "ease-in-out"): [Scene, Scene] => {
	if (!target.marks.some((mark) => mark.note)) return [start, target];

	const across = !!target.value?.across;
	const shapesEnd = target.marks.reduce((latest, mark) => (mark.note ? latest : Math.max(latest, (mark.delay ?? 0) + (mark.length ?? 1))), 1);
	const timed = (mark: Mark): Mark => {
		if (!mark.note) return mark;
		const bar = mark.data?.bar ? boxIn(target, mark.data.bar) : undefined;
		if (bar && mark.kind === "segment") return { ...mark, ...cutTiming(mark, bar, boxIn(start, bar.key), across, ease) };
		if (isHead(mark)) return { ...mark, delay: shapesEnd + NOTE_TIME, length: HEAD_TIME };
		return { ...mark, delay: shapesEnd, length: NOTE_TIME, ...(isDrawn(mark) ? { draw: 1, ease: "linear" } : {}) };
	};

	const end = { ...target, marks: target.marks.map(timed) };
	const notes = new Map(end.marks.filter((mark) => mark.note).map((mark) => [mark.key, mark]));
	const hidden = (mark: Mark): Mark => ({ ...mark, opacity: 0, ...(mark.kind === "text" ? { late: false } : {}), ...(mark.kind === "segment" && mark.draw !== undefined ? { draw: 0, opacity: 1 } : {}) });
	const kept = start.marks.filter((mark) => !notes.has(mark.key));
	return [{ ...start, marks: [...kept, ...[...notes.values()].map(hidden)] }, end];
};
