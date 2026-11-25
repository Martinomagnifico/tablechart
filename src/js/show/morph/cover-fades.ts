// A covered bar that fades in or out in a toggle: over it, the reference line fades from its own colour to the background colour
// with the bar, or back, so it does not change at once at the start or the end.
import { REFERENCE_CLASS } from "../../config";
import { defsOf, svgEl } from "../../draw/svg";
import { clipsIn, copyOf, drawClips, isCovered } from "../../layout/reference-covers";
import type { Box } from "../../layout/collision";
import { movesStart } from "./animate";

let fades = 0;

/** A bar that fades: the element whose opacity it has, and its box in the new drawing. */
export interface Fading {
	element: Element;
	box: Box;
}

const outlineOfBox = ([x, y, width, height]: Box): string => `M${x},${y}h${width}v${height}h${-width}z`;

// Each reference line and its copy in the background colour, with an id, so a group can show them again with `<use>`.
const linesOf = (svg: SVGSVGElement): Element[] =>
	Array.from(svg.querySelectorAll(`.${REFERENCE_CLASS}:not([data-joined])`), (line) => {
		line.id ||= `tablechart-reference-${++fades}`;
		return line;
	});

// Over the fading bars, the line and its copy again, each as strong as the bar shows (the line) or does not (the copy).
const fadeOver = (svg: SVGSVGElement, bars: Fading[], duration: number, done: () => void): void => {
	const id = `tablechart-fade-${++fades}`;
	const clip = svgEl("clipPath", { id, clipPathUnits: "userSpaceOnUse" });
	clip.append(svgEl("path", { d: bars.map(({ box }) => outlineOfBox(box)).join("") }));
	defsOf(svg).append(clip);

	const group = svgEl("g", { "clip-path": `url(#${id})` });
	const uses = linesOf(svg).map((line) => {
		const use = svgEl("use", { href: `#${line.id}` });
		group.append(use);
		return { use, cover: line.getAttribute("data-kind") === "cover" };
	});

	svg.querySelector(`.${REFERENCE_CLASS}`)?.parentElement?.after(group);
	const start = movesStart();

	const frame = (now: number) => {
		if (!group.isConnected) return;
		const shown = Number(getComputedStyle(bars[0].element).opacity);
		for (const { use, cover } of uses) use.style.opacity = String(cover ? shown : 1 - shown);

		if (now - start < duration) requestAnimationFrame(frame);
		else {
			group.remove();
			clip.remove();
			done();
		}
	};

	requestAnimationFrame(frame);
};

/** Fades the line over covered bars that come, and over copies of covered bars that go, with each bar. */
export const fadeCovers = (svg: SVGSVGElement, coming: Fading[], going: { old: Element; fading: Fading }[], duration: number): void => {
	const clips = clipsIn(svg);
	if (!clips) return;

	const arriving = coming.filter(({ element }) => isCovered(element));
	const leaving = going.filter(({ old }) => isCovered(old)).map(({ fading }) => fading);

	if (arriving.length) {
		const copies = arriving.flatMap(({ element }) => copyOf(element) ?? []);
		for (const copy of copies) clips.waiting.add(copy);
		drawClips(clips);

		fadeOver(svg, arriving, duration, () => {
			for (const copy of copies) clips.waiting.delete(copy);
			drawClips(clips);
		});
	}

	if (leaving.length) {
		const outlines = leaving.map(({ box }) => outlineOfBox(box));
		for (const outline of outlines) clips.fading.add(outline);
		drawClips(clips);

		fadeOver(svg, leaving, duration, () => {
			for (const outline of outlines) clips.fading.delete(outline);
			drawClips(clips);
		});
	}
};
