// The names of the rows, such as months: each moves from where it was on the screen to its new place. A name that is new on the
// chart fades in, and one that is no longer shown fades out, such as the name of a point whose group is turned off.
import type { ChartState } from "../../types";
import { drift, fadeIn, fadeOut } from "./animate";
import type { Snapshot } from "./snapshot";

const shownOn = (name: HTMLElement): boolean => !name.hidden && !name.hasAttribute("data-left-out") && name.dataset.place !== "none";

/** Moves each name of a row from where it was in `before`. */
export const morphNames = (before: Snapshot, state: ChartState, duration: number): void => {
	for (const [index, name] of state.categories.entries()) {
		const old = before.names[index];
		const was = before.nameElements[index];
		if (!old || !was) continue;

		const wasShown = shownOn(was);
		const isShown = shownOn(name);

		if (!wasShown && isShown) {
			fadeIn(name, duration);
			continue;
		}

		if (wasShown && !isShown) {
			if (name.parentElement) fadeOut(was, name.parentElement, duration);
			continue;
		}

		const now = name.getBoundingClientRect();
		const shiftX = old.left - now.left;
		const shiftY = old.top - now.top;
		if (Math.abs(shiftX) < 0.5 && Math.abs(shiftY) < 0.5) continue;

		// Its own transform, such as the centring on its place, stays under the move.
		const transform = getComputedStyle(name).transform;
		const own = transform === "none" ? "" : transform;
		drift(name, `translate(${shiftX}px, ${shiftY}px) ${own}`.trim(), own || "none", duration, false);
	}
};
