// The marks of the drawing: a shape moves, a path changes its shape, a new mark fades in, and a mark that is gone fades out.
import type { ChartState } from "../../types";
import { clip, drift, fadeIn, fadeOut, move, type Reshape, reshape } from "./animate";
import { type Drift, onBaseline } from "./drift";
import { type Mapping, mapBox, mapPath, pathsBetween } from "./paths";
import { boxOf, type Mark, markKey, marksOf, type Snapshot } from "./snapshot";
import { flatOn, hiddenClip, type StackMove, stackKey } from "./stacks";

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
		const ghost = fadeOut(element, state.svg, duration, true, inOldPlace, look?.opacity);
		const stack = stacks.get(stackKey(element));
		const start = placed(look?.transform);
		const shown = look?.clip ?? "inset(0)";

		// With a pattern, it moves and is clipped instead, so its pattern is not squeezed.
		if (stack && ghost.hasAttribute("data-plain")) {
			drift(ghost, start, placed(look?.transform, stack.axis ? 0 : stack.shift, stack.axis ? stack.shift : 0), duration);
			clip(ghost, shown, hiddenClip(stack), duration);
			return;
		}

		if (stack) {
			drift(ghost, start, flatOn(stack, stack.shift, [mapping.scaleX, mapping.scaleY, mapping.shiftX, mapping.shiftY]), duration);
			return;
		}

		const along = !!(baseline.x || baseline.y) && onBaseline(element) && !element.hasAttribute("transform");
		if (along || look?.transform) drift(ghost, start, placed(look?.transform, along ? baseline.x : 0, along ? baseline.y : 0), duration);
		if (look?.clip) clip(ghost, look.clip, look.clip, duration);
	};

	for (const element of marksOf(state)) {
		const key = markKey(element);
		const index = used.get(key) ?? 0;
		used.set(key, index + 1);
		const old = before.marks.get(key)?.[index];
		const path = element.getAttribute("d");

		if (!old) {
			fadeIn(element, duration);

			// A new column comes up with the baseline, from where the baseline was; a part of a stack grows from the part under it.
			const stack = stacks.get(stackKey(element));
			const moves = baseline.x || baseline.y;

			if (stack && element.hasAttribute("data-plain")) {
				drift(element, stack.axis ? `translate(0, ${-stack.shift}px)` : `translate(${-stack.shift}px, 0)`, "none", duration, false);
				clip(element, hiddenClip(stack), "inset(0)", duration);
			} else if (stack) drift(element, flatOn(stack, -stack.shift), "none", duration, false);
			else if (moves && onBaseline(element) && !element.hasAttribute("transform")) {
				drift(element, `translate(${-baseline.x}px, ${-baseline.y}px)`, "none", duration, false);
			}

			continue;
		}

		if (element.tagName === "path" && old.path && path) {
			const from = mapPath(old.path, mapping);
			if (from === path) continue;
			const at = pathsBetween(from, path);

			if (at) changes.push({ path: element, at });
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
