// Puts a scene on the page: each mark has one element, found again by its key, and only what changed is written.
import type { Mark, Point, Scene } from "../scene";
import { arcPath, runPath } from "./paths";

const SVG = "http://www.w3.org/2000/svg";

export interface Canvas {
	svg: SVGSVGElement;

	/** Over the drawing, for the texts. */
	layer: HTMLElement;
}

const TAGS: Record<Mark["kind"], string> = { box: "rect", run: "path", point: "circle", segment: "line", arc: "path", text: "div" };

const tagOf = (mark: Mark): string => (mark.kind === "point" && mark.shape !== "circle" ? (mark.shape === "square" ? "rect" : "polygon") : TAGS[mark.kind]);

// The elements of each drawing by key, and the mark each one shows now.
const elements = new WeakMap<SVGSVGElement, Map<string, Element>>();
const written = new WeakMap<Element, Mark>();

// The style of a mark as written, so a new one, such as names that get smaller, replaces it.
const styles = new WeakMap<Element, string>();

const make = (mark: Mark): Element =>
	mark.kind === "text" ? document.createElement("div") : document.createElementNS(SVG, tagOf(mark));

const set = (element: Element, values: Record<string, number | string>): void => {
	for (const [name, value] of Object.entries(values)) element.setAttribute(name, typeof value === "number" ? String(Math.round(value * 100) / 100) : value);
};

/** A point as a circle, a square or a diamond of the same weight. */
const writePoint = (element: Element, { x, y, size, shape }: Point): void => {
	if (shape === "circle") set(element, { cx: x, cy: y, r: size });
	else if (shape === "square") set(element, { x: x - size * 0.88, y: y - size * 0.88, width: size * 1.76, height: size * 1.76 });
	else set(element, { points: [[x, y - size * 1.2], [x + size * 1.2, y], [x, y + size * 1.2], [x - size * 1.2, y]].join(" ") });
};

const write = (element: Element, mark: Mark): void => {
	if (element.getAttribute("class") !== mark.class) element.setAttribute("class", mark.class);

	if (styles.get(element) !== mark.style) {
		element.setAttribute("style", mark.style);
		styles.set(element, mark.style);
	}

	const style = (element as HTMLElement | SVGElement).style;
	style.opacity = String(mark.opacity);
	style.visibility = mark.opacity > 0 ? "" : "hidden";

	if (mark.kind === "box") set(element, { x: mark.x, y: mark.y, width: Math.max(mark.width, 0), height: Math.max(mark.height, 0) });
	else if (mark.kind === "run") set(element, { d: runPath(mark) || "M0,0" });
	else if (mark.kind === "arc") set(element, { d: arcPath(mark) || "M0,0" });
	else if (mark.kind === "segment") set(element, { x1: mark.x1, y1: mark.y1, x2: mark.x2, y2: mark.y2 });
	else if (mark.kind === "point") writePoint(element, mark);
	else {
		if (element.textContent !== mark.text) element.textContent = mark.text;
		if (mark.fit) style.setProperty("--tf-fit", String(mark.fit));
		else style.removeProperty("--tf-fit");
		style.transform = `translate(${mark.x}px, ${mark.y}px) translate(-50%, -50%)`;
	}
};

// ---------------------------------------------------------------------------------------------------------------------------------

export const paint = (canvas: Canvas, scene: Scene): void => {
	const made = elements.get(canvas.svg) ?? new Map<string, Element>();
	elements.set(canvas.svg, made);

	if (canvas.svg.getAttribute("width") !== String(scene.width) || canvas.svg.getAttribute("height") !== String(scene.height)) {
		set(canvas.svg, { viewBox: `0 0 ${scene.width} ${scene.height}`, width: scene.width, height: scene.height });
	}

	const keys = new Set<string>();
	let added = false;

	for (const mark of scene.marks) {
		keys.add(mark.key);
		let element = made.get(mark.key);

		// A mark that cannot be seen and has no element yet does not get one, such as a name that is left out.
		if (!element && !mark.opacity) continue;

		if (!element) {
			element = make(mark);
			made.set(mark.key, element);
			added = true;
		}

		if (written.get(element) === mark) continue;
		write(element, mark);
		written.set(element, mark);
	}

	// What is no longer in the scene goes; with something new, every element is put in the order of the scene again.
	for (const [key, element] of made) {
		if (keys.has(key)) continue;
		element.remove();
		made.delete(key);
	}

	if (!added) return;

	for (const mark of scene.marks) {
		const element = made.get(mark.key);
		if (element) (mark.kind === "text" ? canvas.layer : canvas.svg).append(element);
	}
};
