// The stagger of a build as data on the marks: each row starts `step` later than the one before. A line over columns sweeps in
// at an even speed, so it reaches each marker as its column starts to grow, as in the published library.
import type { Mark, Run, Scene } from "../scene";
import { cutInBuild } from "./cut-build";

/** A line or area round a circle grows out one row after the other, as columns do. */
const polarRun = (run: Run, step: number): Run => {
	const length = (run.xs.length - 1) * step + 1;
	return { ...run, length, rowTimes: run.xs.map((_angle, row): [number, number] => [(row * step) / length, 1 / length]) };
};

export const stagger = (scene: Scene, step: number): Scene => ({
	...scene,
	marks: scene.marks.map((mark): Mark => {
		if (mark.kind === "run" && mark.polar) return mark.frame ? mark : polarRun(mark, step);
		if (mark.kind === "run") return { ...mark, length: Math.max(mark.xs.length - 1, 1) * step, ease: "linear" };
		return cutInBuild(mark, mark.row * step, 1) ?? { ...mark, delay: mark.row * step };
	}),
});

/** Each series starts `step` later than the one before, with all its rows at once, as on a radar chart of categories without an order. */
export const staggerSeries = (scene: Scene, step: number): Scene => ({
	...scene,
	marks: scene.marks.map((mark): Mark => {
		const series = mark.source?.series;
		return series === undefined || mark.frame ? mark : { ...mark, delay: series * step };
	}),
});
