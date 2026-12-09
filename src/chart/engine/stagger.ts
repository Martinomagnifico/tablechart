// The stagger of a build as data on the marks: each row starts `step` later than the one before. A line over columns sweeps in
// at an even speed, so it reaches each point as its column starts to grow, as in the published library.
import type { Mark, Scene } from "../scene";
import { cutInBuild } from "./cut-build";

export const stagger = (scene: Scene, step: number): Scene => ({
	...scene,
	marks: scene.marks.map((mark): Mark => {
		if (mark.kind === "run") return { ...mark, length: Math.max(mark.xs.length - 1, 1) * step, ease: "linear" };
		return cutInBuild(mark, mark.row * step, 1) ?? { ...mark, delay: mark.row * step };
	}),
});
