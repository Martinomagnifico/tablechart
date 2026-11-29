// The stagger of a build as data on the marks: each row starts `step` later than the one before, a line or area at each of its rows.
import type { Mark, Scene } from "../scene";

export const stagger = (scene: Scene, step: number): Scene => ({
	...scene,
	marks: scene.marks.map((mark): Mark => (mark.kind === "run" ? { ...mark, rowDelays: mark.xs.map((_x, row) => row * step) } : { ...mark, delay: mark.row * step })),
});
