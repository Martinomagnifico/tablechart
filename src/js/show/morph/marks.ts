// The marks of the drawing: a shape moves, a path changes its shape, a new mark fades in, and a mark that is gone fades out.
import { LEADER_CLASS, POINT_CLASS, REFERENCE_CLASS, SERIES_CLASS } from "../../config";
import { svgEl } from "../../draw/svg";
import type { ChartState } from "../../types";
import { drift, eachFrame, FADE_SHARE, fadeAlong, fadeIn, fadeOut, grow, move, type Reshape, reshape, resize, shift } from "./animate";
import { type Drift, onBaseline } from "./drift";
import { type Mapping, mapBox, mapPath, pathsBetween } from "./paths";
import { collapsesOf, pathsOf, placeOfPoint, runKey } from "./collapses";
import { boxOf, type Mark, markKey, marksOf, type Snapshot } from "./snapshot";
import { type Fading, fadeCovers } from "./cover-fades";
import { followGaps } from "./line-gaps";
import { flatBox, type StackMove, stackKey } from "./stacks";

/** Moves the marks of the new drawing from where they were in `before`. */
export const morphMarks = (before: Snapshot, state: ChartState, mapping: Mapping, baseline: Drift, stacks: Map<string, StackMove>, duration: number): void => {
	// How many marks with a key were found again, so the second mark with a key matches the second one before.
	const used = new Map<string, number>();
	const changes: Reshape[] = [];


	// A copy of a mark that is gone stays where it was in the old drawing.
	const matrix = (shiftX: number, shiftY: number) =>
		`matrix(${mapping.scaleX},0,0,${mapping.scaleY},${mapping.shiftX + shiftX},${mapping.shiftY + shiftY})`;

	const inOldPlace = (ghost: Element) => {
		ghost.setAttribute("transform", `${matrix(0, 0)} ${ghost.getAttribute("transform") ?? ""}`.trim());
	};

	// A copy in its old place, with the transform it had if it was still moving, and then shifted.
	const placed = (look: string | null | undefined, shiftX = 0, shiftY = 0): string => {
		const moved = new DOMMatrix().translate(shiftX, shiftY).multiply(new DOMMatrix(matrix(0, 0)));
		return (look ? moved.multiply(new DOMMatrix(look)) : moved).toString();
	};

	// A column that is gone moves with the baseline while it fades, so no gap opens under it; a part of a stack shrinks onto the
	// part under it. A mark that was still moving goes on from how it looked.
	// A mark whose look comes from its groups, such as the path of an area, fades in copies of those groups, so it keeps its colour.
	const holderOf = (element: Element): Element => {
		const groups: Element[] = [];
		for (let group = element.parentElement; group && group.tagName === "g"; group = group.parentElement) groups.push(group);
		if (!groups.length || element.getAttribute("class")) return state.svg;

		let outer: Element = state.svg;
		for (const group of groups.reverse()) {
			const holder = group.cloneNode(false) as Element;
			for (const name of ["mask", "clip-path", "id"]) holder.removeAttribute(name);
			holder.setAttribute("data-ghost", "");
			if (outer === state.svg) state.svg.prepend(holder);
			else outer.append(holder);
			outer = holder;
		}

		return outer;
	};

	// In a stack, the places of the series that are off: in the new drawing, where a series that goes ends, and in the old one, where
	// a series that comes starts. Read in the new drawing; a place that was not there yet is the bottom of its series before.
	const places = collapsesOf(state.svg);
	const ahead = pathsOf(places);
	const behind = new Map([...before.collapses].map(([key, path]) => [key, mapPath(path, mapping)]));

	for (const list of before.marks.values()) {
		for (const { element } of list) {
			const key = runKey(element);
			const collapsed = element.getAttribute("data-collapsed");
			if (key && collapsed && !behind.has(key)) behind.set(key, mapPath(collapsed, mapping));
		}
	}

	// The places move too, so a click during the move goes on from where they are.
	for (const [key, place] of places) {
		const from = behind.get(key);
		const at = from && pathsBetween(from, place.getAttribute("d") ?? "");
		if (at) changes.push({ path: place, at });
	}

	const goAway = (old: Mark): Element | null => {
		const { element, look } = old;
		const stack = stacks.get(stackKey(element));

		// Frame by frame, with its own box, so its pattern is not squeezed and its number can be cropped in step with it.
		if (stack && old.box && element.tagName === "rect") {
			const ghost = fadeOut(element, state.svg, duration, { first: true, from: look?.opacity, stay: true });
			const from = mapBox(old.box, mapping);
			resize(ghost, from, flatBox(stack, stack.shift, from), duration);
			return null;
		}

		// A point, such as of a group that is turned off, shrinks away into its middle as it fades. A group moves it to where it is
		// now: a transform on the point itself would be turned around its middle too, and put it somewhere else.
		if (element.classList.contains(POINT_CLASS) && !look?.transform && old.box) {
			const collapsedY = Number.parseFloat(element.getAttribute("data-collapsed-y") ?? "");
			const collapses = Number.isFinite(collapsedY);
			const ghost = fadeOut(element, state.svg, duration, { from: look?.opacity, stay: collapses });
			(ghost as SVGElement).style.removeProperty("translate");
			const [x, y, width, height] = mapBox(old.box, mapping);
			const [oldX, oldY, oldWidth, oldHeight] = old.own ?? old.box;
			const shiftX = x + width / 2 - (oldX + oldWidth / 2);
			const shiftY = y + height / 2 - (oldY + oldHeight / 2);
			const group = svgEl("g", { "data-ghost": "", transform: `translate(${shiftX} ${shiftY})` });
			ghost.before(group);
			group.append(ghost);

			// In a stack, it goes down with its line onto the series under it, and is gone when it gets there.
			if (collapses) {
				const row = Number(element.getAttribute("data-row"));
				const landing = placeOfPoint(ahead, element.getAttribute("data-series") ?? "", row) ?? mapping.y(collapsedY);
				const fall = landing - (y + height / 2);
				eachFrame(duration, (progress) => group.setAttribute("transform", `translate(${shiftX} ${shiftY + fall * progress})`));
				fadeAlong(ghost as SVGElement, look?.opacity ?? 1, 0, duration);
				grow(ghost, 1, 0, duration);
				return null;
			}

			// As fast as its line fades, so no point is left once the line is gone.
			grow(ghost, 1, 0, duration * FADE_SHARE);
			return null;
		}

		// An area of a stack that goes collapses onto the area under it, as the areas above it come down.
		const collapsed = element.getAttribute("data-collapsed");
		const key = runKey(element);
		const place = (key && ahead.get(key)) || (collapsed && mapPath(collapsed, mapping));
		const collapsing = place && old.path ? pathsBetween(mapPath(old.path, mapping), place) : null;
		if (collapsing) {
			const line = element.classList.contains(SERIES_CLASS);
			const ghost = fadeOut(element, holderOf(element), duration, { first: !line, place: inOldPlace, from: look?.opacity, stay: true });
			changes.push({ path: ghost, at: collapsing });

			// Its line goes down with it and is gone when it gets there.
			if (line) fadeAlong(ghost as SVGElement, look?.opacity ?? 1, 0, duration);
			return ghost;
		}

		const ghost = fadeOut(element, holderOf(element), duration, { first: true, place: inOldPlace, from: look?.opacity });
		const start = placed(look?.transform);

		const along = !!(baseline.x || baseline.y) && onBaseline(element) && !element.hasAttribute("transform");
		if (along || look?.transform) drift(ghost, start, placed(look?.transform, along ? baseline.x : 0, along ? baseline.y : 0), duration);
		if (look?.clip) (ghost as SVGElement).style.clipPath = look.clip;
		return ghost;
	};

	// Bars that fade in or out, so a reference line over them can fade with them.
	const coming: Fading[] = [];
	const going: { old: Element; fading: Fading }[] = [];

	for (const element of marksOf(state)) {
		const key = markKey(element);
		const index = used.get(key) ?? 0;
		used.set(key, index + 1);
		const old = before.marks.get(key)?.[index];
		const path = element.getAttribute("d");

		if (!old) {
			// A new column comes up with the baseline, from where the baseline was; a part of a stack grows from the part under it.
			const stack = stacks.get(stackKey(element));
			const box = boxOf(element);

			if (stack && box && element.tagName === "rect") {
				resize(element, flatBox(stack, -stack.shift, box), box, duration);
				continue;
			}

			// A point grows from its middle; in a stack, it also comes up from the series under it, with its line.
			if (element.classList.contains(POINT_CLASS)) {
				grow(element, 0, 1, duration);
				const collapsedY = Number.parseFloat(element.getAttribute("data-collapsed-y") ?? "");
				const box = boxOf(element);

				// With `translate`, which adds to the transform the point already has from its style.
				if (Number.isFinite(collapsedY) && box) {
					const style = (element as SVGElement).style;
					const from = placeOfPoint(behind, element.getAttribute("data-series") ?? "", Number(element.getAttribute("data-row"))) ?? collapsedY;
					const rise = from - (box[1] + box[3] / 2);
					const write = (progress: number) => (style.translate = `0 ${rise * (1 - progress)}px`);
					write(0);
					eachFrame(duration, write, () => style.removeProperty("translate"));
				}

				continue;
			}

			// An area of a stack that comes grows up from the area under it.
			const collapsed = element.getAttribute("data-collapsed");
			const key = runKey(element);
			const place = (key && behind.get(key)) || collapsed;
			const growing = place && path ? pathsBetween(place, path) : null;
			if (growing) {
				changes.push({ path: element, at: growing });
				continue;
			}

			fadeIn(element, duration);
			if (box) coming.push({ element, box });

			if ((baseline.x || baseline.y) && onBaseline(element) && !element.hasAttribute("transform")) {
				drift(element, `translate(${-baseline.x}px, ${-baseline.y}px)`, "none", duration, false);
			}

			continue;
		}

		if (element.tagName === "path" && old.path && path) {
			const from = mapPath(old.path, mapping);
			if (from === path) continue;
			const at = pathsBetween(from, path);

			// A line that joins another fades out on its way there, and one that leaves it fades in, so the shared line does not change at the end.
			const joined = element.hasAttribute("data-joined");
			if (joined !== old.element.hasAttribute("data-joined")) {
				const line = element as SVGElement;
				if (joined) line.style.visibility = "visible";
				fadeAlong(line, joined ? 1 : 0, joined ? 0 : 1, duration, () => line.style.removeProperty("visibility"));
			}

			// A reference line has its gaps where it crosses values and names, so a moved one cannot change shape: it moves as a whole.
			const box = boxOf(element);
			if (at) changes.push({ path: element, at });
			else if (element.classList.contains(REFERENCE_CLASS) && old.box && box) {
				const [x, y, width, height] = mapBox(old.box, mapping);

				// Its gaps follow the texts while it moves; at the end it has the gaps of the new layout again.
				const pieces = element.getAttribute("d") ?? "";

				// A line across only moves up or down, and a line up only sideways, so it never leaves the plot at its ends.
				const across = box[2] >= box[3];
				const shiftX = across ? 0 : x + width / 2 - (box[0] + box[2] / 2);
				const shiftY = across ? y + height / 2 - (box[1] + box[3] / 2) : 0;
				shift(element as SVGElement, shiftX, shiftY, duration);
				followGaps(state, element as SVGGraphicsElement, duration, () => element.setAttribute("d", pieces));
			}
			else {
				goAway(old);
				fadeIn(element, duration);
			}

			continue;
		}

		// A leader of a donut goes round the ring with its number, see `moveAround`.
		if (element.tagName !== "path" && !element.classList.contains(LEADER_CLASS)) {
			const box = boxOf(element);
			if (old.box && box) move(element, mapBox(old.box, mapping), box, duration);
		}

		// A mark that was still fading, or comes back while its copy fades out, fades on from there.
		if (old.look && old.look.opacity < 1) fadeIn(element, duration, old.look.opacity);
	}

	// What was there before and is not found again.
	for (const [key, list] of before.marks) {
		for (const old of list.slice(used.get(key) ?? 0)) {
			const ghost = goAway(old);
			if (ghost && old.box) going.push({ old: old.element, fading: { element: ghost, box: mapBox(old.box, mapping) } });
		}
	}

	reshape(changes, duration);
	fadeCovers(state.svg, coming, going, duration);
};
