// Over a bar on which a reference line has too little contrast, the line is in the background colour: the line itself is clipped
// to the rest of the chart, and a copy in the background colour to those bars.
import { BAR_CLASS, PIECE_CLASS, REFERENCE_CLASS } from "../config";
import { paintOf, surfaceOf } from "../colour/colour";
import { contrastOf, methodOf } from "../colour/core/methods";
import { rgbOf } from "../colour/core/rgb";
import { defsOf, outlineOf, svgEl } from "../draw/svg";

const GEOMETRY = ["x", "y", "width", "height", "rx", "ry", "d", "transform"];

let clips = 0;

export interface Clips {
	inside: SVGPathElement;
	outside: SVGPathElement;
	copies: Element[];

	// Covered bars that fade in, not yet in the inside clip, and the outlines of other fading bars, left out of the outside one.
	waiting: Set<Element>;
	fading: Set<string>;
}

// The clips of each drawing, and the drawing of each covered bar.
const drawings = new WeakMap<SVGSVGElement, Clips>();
const coveredIn = new WeakMap<Element, { copy: Element; clips: Clips }>();

/** The clips of a drawing with covered bars, if it has them. */
export const clipsIn = (svg: SVGSVGElement): Clips | undefined => drawings.get(svg);

/** Whether a bar is covered: the line over it is in the background colour. */
export const isCovered = (bar: Element): boolean => coveredIn.has(bar);

// ---------------------------------------------------------------------------------------------------------------------------------

// Only a bar on which the line has too little contrast, and the background colour has more.
const needsCover = (bar: Element, figure: HTMLElement, ink: number[]): boolean => {
	const method = methodOf(figure);
	const fill = rgbOf(paintOf(bar));
	const contrast = contrastOf(method, ink, fill);
	return contrast < method.thin && contrastOf(method, surfaceOf(figure), fill) > contrast;
};

// The covered bars, and everything but those, larger than the chart, so the line itself is left out over them.
// One path each: Safari paints a line in a clip of several shapes thinner, with long dots.
export const drawClips = (clips: Clips): void => {
	const outlines = clips.copies.map((copy) => [copy, outlineOf(copy as SVGElement)] as const);
	const inside = outlines.flatMap(([copy, outline]) => (clips.waiting.has(copy) ? [] : [outline])).join("");
	clips.inside.setAttribute("d", inside || "M0,0z");
	clips.outside.setAttribute("d", `M-100000,-100000h200000v200000h-200000z${outlines.map(([, outline]) => outline).join("")}${[...clips.fading].join("")}`);
};

/** The copy of a covered bar in its clips. */
export const copyOf = (bar: Element): Element | undefined => coveredIn.get(bar)?.copy;

/** Gives the copy of a covered bar the shape the bar has now, such as on each frame of a toggle. */
export const followBar = (bar: Element): void => {
	const covered = coveredIn.get(bar);
	if (!covered) return;

	for (const name of GEOMETRY) {
		const value = bar.getAttribute(name);
		if (value === null) covered.copy.removeAttribute(name);
		else covered.copy.setAttribute(name, value);
	}

	drawClips(covered.clips);
};

// Once per drawing: a clip for the copies and one for the lines, each on a group, so the clip stays in place while a line moves.
const clipsOf = (svg: SVGSVGElement): Clips | null => {
	const known = drawings.get(svg);
	if (known?.inside.isConnected) return known;

	const covers = Array.from(svg.querySelectorAll<SVGElement>(`.${REFERENCE_CLASS}[data-kind="cover"]`));
	if (!covers.length) return null;

	const id = `tablechart-cover-${++clips}`;
	const within = svgEl("clipPath", { id, clipPathUnits: "userSpaceOnUse" });
	const around = svgEl("clipPath", { id: `${id}-out`, clipPathUnits: "userSpaceOnUse" });
	const inside = svgEl("path", {});
	const outside = svgEl("path", { "clip-rule": "evenodd" });
	within.append(inside);
	around.append(outside);
	defsOf(svg).append(within, around);

	for (const line of svg.querySelectorAll<SVGElement>(`.${REFERENCE_CLASS}`)) {
		const group = svgEl("g", { "clip-path": `url(#${line.dataset.kind === "cover" ? id : `${id}-out`})` });
		line.before(group);
		group.append(line);
	}

	const made = { inside, outside, copies: [], waiting: new Set<Element>(), fading: new Set<string>() };
	drawings.set(svg, made);
	return made;
};

/** Chooses the bars to cover, again when the colours change, such as in dark mode. */
export const coverBars = (figure: HTMLElement, svg: SVGSVGElement | null = figure.querySelector("svg")): void => {
	const clips = svg && clipsOf(svg);
	if (!svg || !clips) return;

	const line = svg.querySelector(`.${REFERENCE_CLASS}:not([data-kind="cover"])`);
	const ink = line ? rgbOf(getComputedStyle(line).stroke) : [];
	const bars = Array.from(svg.querySelectorAll<SVGElement>(`.${BAR_CLASS}, .${PIECE_CLASS}`));
	const covered = bars.filter((bar) => line && !bar.closest("defs, mask, clipPath, [data-ghost]") && needsCover(bar, figure, ink));

	clips.copies = [];
	clips.waiting.clear();
	clips.fading.clear();

	// The copies are not in the drawing: they keep the shape of each bar for the outlines in the clips.
	for (const bar of covered) {
		const copy = svgEl(bar.tagName as "rect" | "path");
		clips.copies.push(copy);
		coveredIn.set(bar, { copy, clips });
		followBar(bar);
	}

	drawClips(clips);
};
