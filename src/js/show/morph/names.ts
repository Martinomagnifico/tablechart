// The names of the rows, such as months: each moves from where it was on the screen to its new place. A name that is new on the
// chart fades in, and one that is no longer shown fades out, such as the name of a point whose group is turned off.
import type { ChartState } from "../../types";
import { drift, fadeIn, fadeOut } from "./animate";
import type { Snapshot } from "./snapshot";

/** A copy of a name that goes is out of the grid of names, at its old place, so the names that stay keep one line. */
const atOldPlace =
	(box: DOMRect, container: HTMLElement) =>
	(ghost: Element): void => {
		const holder = getComputedStyle(container).position === "static" ? (container.offsetParent as HTMLElement | null) : container;
		const frame = holder?.getBoundingClientRect() ?? new DOMRect();
		const left = box.left - frame.left - (holder?.clientLeft ?? 0);
		const top = box.top - frame.top - (holder?.clientTop ?? 0);
		Object.assign((ghost as HTMLElement).style, { position: "absolute", left: `${left}px`, top: `${top}px`, width: `${box.width}px`, margin: "0", transform: "none", translate: "none" });
	};

const shownOn = (name: HTMLElement): boolean => !name.hidden && !name.hasAttribute("data-left-out") && name.dataset.place !== "none";

/** Moves each name of a row from where it was in `before`. A name whose row left the chart, such as of a group turned off, fades out. */
export const morphNames = (before: Snapshot, state: ChartState, duration: number): void => {
	const rows = state.rows.map((row, index) => row.index ?? index);
	const container = state.categories[0]?.parentElement;

	for (const [index, was] of before.nameElements.entries()) {
		if (!rows.includes(before.nameRows[index]) && shownOn(was) && container) fadeOut(was, container, duration, { place: atOldPlace(before.names[index], container) });
	}

	for (const [index, name] of state.categories.entries()) {
		const at = before.nameRows.indexOf(rows[index] ?? index);
		const old = before.names[at];
		const was = before.nameElements[at];

		// A name whose row came back, such as of a group turned on again, fades in.
		if (!old || !was) {
			if (shownOn(name)) fadeIn(name, duration);
			continue;
		}

		const wasShown = shownOn(was);
		const isShown = shownOn(name);

		if (!wasShown && isShown) {
			fadeIn(name, duration);
			continue;
		}

		if (wasShown && !isShown) {
			if (name.parentElement) fadeOut(was, name.parentElement, duration, { place: atOldPlace(old, name.parentElement) });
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
