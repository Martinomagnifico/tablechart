// The moves themselves: fading in, fading out, moving a shape, and changing the shape of paths.
import { followBar, isCovered } from "../../layout/reference-covers";
import { HALO_CLASS, POINT_CLASS, RULE_CLASS } from "../../config";
import { dashOf } from "../../colour/edges/lines";
import { openSides } from "../../colour/edges/sides";
import type { Box } from "./snapshot";

// The curve of `easeOut` below, so a path that changes shape keeps up with the points and numbers on it.
const EASE = "cubic-bezier(0.33, 1, 0.68, 1)";

const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

// One start for every move of a toggle, so moves made frame by frame, such as a line and its label, keep step from the first frame.
// It is the first frame after the click, where the animations of the browser start too; null until that frame.
let started: number | null = 0;

/** Starts the clock of the moves of one toggle. */
export const startMoves = (): void => {
	started = null;
};

/**
 * Calls `step` on each frame of the moves of the current toggle, with how far they are (eased, from 0 to 1), and then `done`.
 * It stops once `alive` is false, such as for an element that a new layout replaced. In Safari, an animation of the browser runs
 * on a clock of its own, so moves that must keep in step are made frame by frame on this one.
 */
export const eachFrame = (duration: number, step: (progress: number) => void, done?: () => void, alive?: () => boolean): void => {
	const own = started === 0 ? performance.now() : null;

	const frame = (now: number) => {
		if (alive && !alive()) return;
		if (started === null) started = now;
		const start = own ?? started;
		const progress = Math.min(Math.max((now - start) / duration, 0), 1);
		step(easeOut(progress));
		if (progress < 1) requestAnimationFrame(frame);
		else done?.();
	};

	requestAnimationFrame(frame);
};

/** Fades an element from `from` to `to` with the moves of the current toggle. */
export const fadeAlong = (element: HTMLElement | SVGElement, from: number, to: number, duration: number, done?: () => void): void => {
	element.style.opacity = String(from);
	eachFrame(duration, (progress) => element.style.setProperty("opacity", String(from + (to - from) * progress)), () => {
		// A copy that faded out stays out until it is removed, which can be a frame later.
		if (!(to === 0 && element.closest("[data-ghost]"))) element.style.removeProperty("opacity");
		done?.();
	});
};

export interface Reshape {
	path: Element;
	at: (progress: number) => string;
}

// ---------------------------------------------------------------------------------------------------------------------------------

// The shape in the clip of a border: the border is a stroke twice as wide, clipped to a copy of the mark.
const borderClipOf = (element: Element): Element | null => {
	const id = /url\(["']?#([^"')]+)/.exec(element.getAttribute("clip-path") ?? "")?.[1];
	return id ? (element.ownerDocument.getElementById(id)?.firstElementChild ?? null) : null;
};

// A copy has no clip of its own, so its border goes inside its edge: a border of half the width, which looks the same.
const innerBorder = (element: Element): void => {
	if (!element.hasAttribute("data-edge")) return;
	const width = Number.parseFloat(getComputedStyle(element).strokeWidth) || 0;
	element.removeAttribute("clip-path");
	(element as SVGElement).style.strokeWidth = `${width / 2}`;
};

// The dashes that leave out the sides of a border along the baseline or a gap, worked out again for the size the mark has now.
const borderDash = (element: Element): (() => void) => {
	if (!element.hasAttribute("data-edge")) return () => {};
	const rules = Array.from(element.closest("svg")?.querySelectorAll<SVGLineElement>(`line.${RULE_CLASS}`) ?? []);
	const open = openSides(element as SVGGeometryElement, rules);
	return () => (element as SVGElement).style.setProperty("--_edge-dash", dashOf(element as SVGGeometryElement, open));
};

// Faded to `amount`.
const faded = (amount = 0): Keyframe => ({ opacity: amount });

// The edge of a number on a pattern goes to the background colour as the number fades (`--_edge-fade`), so on its fading mark it has
// the colour of that mark, without the pattern. Set on each frame, so it needs no registered property.
const fadeEdge = (element: Element, fading: Animation): void => {
	if (!element.hasAttribute("data-on-pattern")) return;
	const style = (element as HTMLElement).style;

	const frame = () => {
		if (fading.playState !== "running") {
			style.removeProperty("--_edge-fade");
			return;
		}

		style.setProperty("--_edge-fade", String(1 - Number.parseFloat(getComputedStyle(element).opacity)));
		requestAnimationFrame(frame);
	};

	frame();
};

/** Fades in, from `from`: more than 0 for a mark that was still fading when the chart changed again. */
export const fadeIn = (element: Element, duration: number, from = 0, edge = true): void => {
	const fading = element.animate([faded(from), {}], { duration, easing: EASE });
	if (edge) fadeEdge(element, fading);
};

// The copies of old patterns in a drawing, by their old id, and how many fading copies of marks use each.
const kept = new WeakMap<Element, Map<string, { pattern: Element; users: number }>>();

// A copy keeps the pattern of the old drawing while it fades: that pattern goes into the new drawing until no copy uses it.
const keepPattern = (ghost: Element, element: Element, into: Element): (() => void) => {
	const svg = into.closest("svg");
	const used: string[] = [];
	if (!svg) return () => {};

	const patterns = kept.get(svg) ?? new Map<string, { pattern: Element; users: number }>();
	kept.set(svg, patterns);

	for (const mark of [ghost, ...ghost.querySelectorAll("[data-plain]")]) {
		const plain = mark.getAttribute("data-plain");
		if (!plain) continue;

		const property = mark.classList.contains("tablechart-slice") ? "stroke" : "fill";
		const style = (mark as SVGElement).style;
		const id = /url\(["']?#([^"')]+)/.exec(style.getPropertyValue(property))?.[1];
		if (!id || svg.querySelector(`[id="${id}"]`)) continue;

		let entry = patterns.get(id);
		const old = element.closest("svg")?.querySelector(`[id="${id}"]`);

		if (!entry && old) {
			const pattern = old.cloneNode(true) as Element;
			pattern.id = `${id}-gone`;
			svg.querySelector("defs")?.append(pattern);
			entry = { pattern, users: 0 };
			patterns.set(id, entry);
		}

		if (!entry) {
			style.setProperty(property, plain);
			continue;
		}

		entry.users += 1;
		used.push(id);
		style.setProperty(property, `url(#${entry.pattern.id})`);
	}

	return () => {
		for (const id of used) {
			const entry = patterns.get(id);
			if (!entry || --entry.users > 0) continue;
			entry.pattern.remove();
			patterns.delete(id);
		}
	};
};

export interface FadeOut {
	/** Under the other marks rather than over them. */
	first?: boolean;
	/** Puts the copy in place before it is added. */
	place?: (ghost: Element) => void;
	/** The opacity it starts from, if it was still fading. */
	from?: number;
	/** Stays as it is for the whole move and goes at the end, such as a part of a stack that shrinks. */
	stay?: boolean;
	/** The edge of a number on a pattern fades with it; not if the number follows its mark, which does not fade. */
	edge?: boolean;
}

// A copy of what is gone, in the new drawing, that fades out where it was and is then removed.
/** The share of a move in which a mark that goes fades out. */
export const FADE_SHARE = 0.6;

export const fadeOut = (element: Element, into: Element, duration: number, options: FadeOut = {}): Element => {
	const { first = false, place, from, stay = false, edge = true } = options;
	const ghost = element.cloneNode(true) as Element;
	place?.(ghost);
	ghost.removeAttribute("mask");
	ghost.removeAttribute("clip-path");

	const release = keepPattern(ghost, element, into);
	ghost.setAttribute("data-ghost", "");

	// Without the transitions of the build, such as the delayed fade of a point, which would hold back a fade frame by frame.
	(ghost as SVGElement).style.transition = "none";

	if (first) into.prepend(ghost);
	else into.append(ghost);

	// A copy of a copy that was still fading out takes its place.
	if (element.hasAttribute("data-ghost")) element.remove();

	for (const mark of [ghost, ...ghost.querySelectorAll("[data-edge]")]) innerBorder(mark);

	// From its own opacity, such as that of a gridline, unless it was still fading.
	const start = from === undefined ? {} : faded(from);
	const fade = ghost.animate([start, stay ? {} : faded()], { duration: stay ? duration : duration * FADE_SHARE, easing: EASE });
	if (edge && !stay) fadeEdge(ghost, fade);

	fade.onfinish = () => {
		let group = ghost.parentElement;
		ghost.remove();

		// A copy that was put in groups of copies, such as a point or the path of an area, takes those groups along.
		while (group?.hasAttribute("data-ghost") && !group.childElementCount) {
			const above: HTMLElement | null = group.parentElement;
			group.remove();
			group = above;
		}
		release();
	};

	return ghost;
};

// A mark or number also moves from one transform to another, such as with the baseline. A copy keeps its last transform until it is gone.
export const drift = (element: Element, from: string, to: string, duration: number, copy = true): void => {
	const style = (element as SVGElement | HTMLElement).style;
	style.transformBox = "view-box";
	style.transformOrigin = "0 0";
	const moving = element.animate([{ transform: from }, { transform: to }], { duration, easing: EASE, fill: copy ? "forwards" : "none" });
	if (copy) return;

	moving.onfinish = () => {
		style.transformBox = "";
		style.transformOrigin = "";
	};
};

// A mark grows or shrinks around its middle, such as a point that comes or goes.
export const grow = (element: Element, from: number, to: number, duration: number): void => {
	const style = (element as SVGElement).style;
	style.transformBox = "fill-box";
	style.transformOrigin = "center";
	const growing = element.animate([{ scale: from }, { scale: to }], { duration, easing: EASE, fill: "forwards" });

	// A copy keeps its last size until it is gone.
	if (element.hasAttribute("data-ghost")) return;

	growing.onfinish = () => {
		growing.cancel();
		style.removeProperty("transform-box");
		style.removeProperty("transform-origin");
	};
};

// Moves a text from its old place, as `left` and `top`.
export const slide = (element: HTMLElement, start: { left: string; top: string }, duration: number): void => {
	element.animate([start, {}], { duration, easing: EASE });
};

// A bar with a pattern, or a part of a stack that comes or goes, changes its box frame by frame. It stops if a new layout sets another box.
export const resize = (element: Element, from: Box, to: Box, duration: number): void => {
	if (from.every((value, index) => Math.abs(value - to[index]) < 0.01)) return;

	const names = ["x", "y", "width", "height"];
	let written = "";

	// The clip and the dashes of a border change with the mark, so the border keeps its width and its sides.
	const border = borderClipOf(element);
	const dash = borderDash(element);

	const write = (progress: number) => {
		const values = names.map((_name, index) => from[index] + (to[index] - from[index]) * progress);

		names.forEach((name, index) => {
			element.setAttribute(name, String(values[index]));
			border?.setAttribute(name, String(values[index]));
		});

		followBar(element);

		dash();

		written = names.map((name) => element.getAttribute(name)).join();
	};

	write(0);
	eachFrame(duration, write, undefined, () => element.isConnected && names.map((name) => element.getAttribute(name)).join() === written);
};

// A shape moves, and a bar also scales, from its old box to its new one.
export const move = (element: Element, from: Box, to: Box, duration: number): void => {
	// A bar under a reference line in the background colour too, so the clip of that line follows it.
	if (element.tagName === "rect" && !element.classList.contains(POINT_CLASS) && (element.hasAttribute("data-plain") || element.hasAttribute("data-edge") || isCovered(element))) {
		resize(element, from, to, duration);
		return;
	}

	const [fromX, fromY, fromWidth, fromHeight] = from;
	const [toX, toY, toWidth, toHeight] = to;

	// A round shape, and a point of any shape, only moves, from its old centre to its new one.
	const point = element.matches(`.${POINT_CLASS}, .${HALO_CLASS}[data-kind="point"]`);
	const round = point || (element.tagName !== "rect" && element.tagName !== "line");
	const scaleX = round || !toWidth ? 1 : fromWidth / toWidth;
	const scaleY = round || !toHeight ? 1 : fromHeight / toHeight;
	const shiftX = round ? fromX + fromWidth / 2 - (toX + toWidth / 2) : fromX - toX * scaleX;
	const shiftY = round ? fromY + fromHeight / 2 - (toY + toHeight / 2) : fromY - toY * scaleY;
	const still = Math.abs(shiftX) < 0.01 && Math.abs(shiftY) < 0.01 && scaleX === 1 && scaleY === 1;
	if (still) return;

	const style = (element as SVGElement).style;

	// A point moves frame by frame, on the clock of the lines and areas it is on, so it stays on them.
	if (point) {
		const write = (left: number) => (style.translate = `${shiftX * left}px ${shiftY * left}px`);
		write(1);
		eachFrame(duration, (progress) => write(1 - progress), () => style.removeProperty("translate"), () => element.isConnected);
		return;
	}

	style.transformBox = "view-box";
	style.transformOrigin = "0 0";
	const start = { transform: `matrix(${scaleX},0,0,${scaleY},${shiftX},${shiftY})` };
	const moving = element.animate([start, { transform: "none" }], { duration, easing: EASE });

	moving.onfinish = () => {
		style.transformBox = "";
		style.transformOrigin = "";
	};
};

/**
 * Moves an element from `shiftX`, `shiftY` back to its place, in step with `reshape` and `resize`. On SVG in units of the drawing,
 * as a `transform`; on HTML in pixels, as `translate`.
 */
export const shift = (element: HTMLElement | SVGElement, shiftX: number, shiftY: number, duration: number, done?: () => void): void => {
	const svg = element instanceof SVGElement;

	const write = (left: number) => {
		if (svg) element.setAttribute("transform", `translate(${shiftX * left} ${shiftY * left})`);
		else element.style.translate = `${shiftX * left}px ${shiftY * left}px`;
	};

	write(1);
	const end = () => {
		if (svg) element.removeAttribute("transform");
		else element.style.removeProperty("translate");
		done?.();
	};

	eachFrame(duration, (progress) => write(1 - progress), end, () => element.isConnected);
};

// One loop for every path that changes shape, at the pace of the other moves.
export const reshape = (changes: Reshape[], duration: number): void => {
	if (!changes.length) return;
	const write = (progress: number) => {
		for (const { path, at } of changes) path.setAttribute("d", at(progress));
	};

	write(0);
	eachFrame(duration, write);
};
