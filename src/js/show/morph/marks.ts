// The marks of the drawing: a shape moves, a path changes its shape, a new mark fades in, and a mark that is gone fades out.
import { POINT_CLASS, REFERENCE_CLASS } from "../../config";
import type { ChartState } from "../../types";
import { afterMoves, drift, fadeIn, fadeOut, grow, move, type Reshape, reshape, resize, shift } from "./animate";
import { type Drift, onBaseline } from "./drift";
import { type Mapping, mapBox, mapPath, pathsBetween } from "./paths";
import { boxOf, type Mark, markKey, marksOf, type Snapshot } from "./snapshot";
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
	const goAway = (old: Mark) => {
		const { element, look } = old;
		const stack = stacks.get(stackKey(element));

		// Frame by frame, with its own box, so its pattern is not squeezed and its number can be cropped in step with it.
		if (stack && old.box && element.tagName === "rect") {
			const ghost = fadeOut(element, state.svg, duration, { first: true, from: look?.opacity, stay: true });
			const from = mapBox(old.box, mapping);
			resize(ghost, from, flatBox(stack, stack.shift, from), duration);
			return;
		}

		// A point, such as of a group that is turned off, shrinks away into its middle.
		if (element.classList.contains(POINT_CLASS) && !look?.transform) {
			grow(fadeOut(element, state.svg, duration, { place: inOldPlace, from: look?.opacity, stay: true }), 1, 0, duration);
			return;
		}

		const ghost = fadeOut(element, state.svg, duration, { first: true, place: inOldPlace, from: look?.opacity });
		const start = placed(look?.transform);

		const along = !!(baseline.x || baseline.y) && onBaseline(element) && !element.hasAttribute("transform");
		if (along || look?.transform) drift(ghost, start, placed(look?.transform, along ? baseline.x : 0, along ? baseline.y : 0), duration);
		if (look?.clip) (ghost as SVGElement).style.clipPath = look.clip;
	};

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

			// A point grows from its middle.
			if (element.classList.contains(POINT_CLASS)) {
				grow(element, 0, 1, duration);
				continue;
			}

			fadeIn(element, duration);

			if ((baseline.x || baseline.y) && onBaseline(element) && !element.hasAttribute("transform")) {
				drift(element, `translate(${-baseline.x}px, ${-baseline.y}px)`, "none", duration, false);
			}

			continue;
		}

		if (element.tagName === "path" && old.path && path) {
			const from = mapPath(old.path, mapping);
			if (from === path) continue;
			const at = pathsBetween(from, path);

			// A line that now joins another at its place stays visible until it is there.
			if (element.hasAttribute("data-joined") && !old.element.hasAttribute("data-joined")) {
				(element as SVGElement).style.visibility = "visible";
				afterMoves(duration, () => (element as SVGElement).style.removeProperty("visibility"));
			}

			// A reference line has its gaps where it crosses values and names, so a moved one cannot change shape: it moves as a whole.
			const box = boxOf(element);
			if (at) changes.push({ path: element, at });
			else if (element.classList.contains(REFERENCE_CLASS) && old.box && box) {
				const [x, y, width, height] = mapBox(old.box, mapping);
				shift(element as SVGElement, x + width / 2 - (box[0] + box[2] / 2), y + height / 2 - (box[1] + box[3] / 2), duration);
			}
			else {
				goAway(old);
				fadeIn(element, duration);
			}

			continue;
		}

		if (element.tagName !== "path") {
			const box = boxOf(element);
			if (old.box && box) move(element, mapBox(old.box, mapping), box, duration);
		}

		// A mark that was still fading, or comes back while its copy fades out, fades on from there.
		if (old.look && old.look.opacity < 1) fadeIn(element, duration, old.look.opacity);
	}

	// What was there before and is not found again.
	for (const [key, list] of before.marks) {
		for (const old of list.slice(used.get(key) ?? 0)) goAway(old);
	}

	reshape(changes, duration);
};
