// Numbers that a gridline goes through get a halo, if the gridlines show clearly (`--tablechart-grid-opacity`, `-color`, `-width`).
import { contrastOf, WCAG } from "../js/colour/core/methods";
import { over, rgbOf } from "../js/colour/core/rgb";
import { surfaceOf } from "../js/colour/colour";
import { crosses } from "./annotations/clear-inside";
import { valueAreas } from "./annotations/marks";
import type { Scene, Segment } from "./scene";

// Below this contrast with the background, a gridline hardly shows through digits.
const CLEAR = 1.5;

/** Whether the gridlines of a chart show clearly enough over its background to need halos. */
export const gridShows = (figure: HTMLElement, svg: SVGSVGElement): boolean => {
	const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
	probe.setAttribute("class", "tablechart-grid");
	svg.append(probe);
	const style = getComputedStyle(probe);
	const [red, green, blue, alpha] = rgbOf(style.stroke);
	const strength = alpha * Number.parseFloat(style.strokeOpacity || "1") * Number.parseFloat(style.opacity || "1");
	probe.remove();
	const surface = surfaceOf(figure).slice(0, 3);
	return contrastOf(WCAG, over([red, green, blue, strength], surface), surface) >= CLEAR;
};

const isGridline = (mark: Scene["marks"][number]): mark is Segment => mark.kind === "segment" && mark.class === "tablechart-grid" && mark.opacity > 0;

/** The scene with a halo on each number that a gridline goes through where it settles; not inside a part, which covers the gridlines. */
export const withGridHalos = (scene: Scene, layer: Element): Scene => {
	const lines = scene.marks.filter(isGridline);
	if (!lines.length) return scene;

	const values = valueAreas(scene, layer);
	const marks = scene.marks.map((mark) => {
		const area = mark.kind === "text" ? values.get(mark.key) : undefined;
		if (mark.kind !== "text" || !area || mark.halo || mark.data?.place === "inside") return mark;
		return lines.some((line) => crosses(area, line)) ? { ...mark, halo: 1, haloLate: true } : mark;
	});

	return { ...scene, marks };
};
