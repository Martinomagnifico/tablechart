// Series whose colours look nearly the same, as in the published library: only with `debug: true`, as advice while working on a page.
import { warnAlike } from "../../js/colour/alike";
import { resolve } from "../../js/colour/core/rgb";
import { inkOf } from "../charts/common";
import { isMuted } from "../highlight";

/** Columns and bars only: lines have points and dashes of their own. */
export const checkAlike = (figure: HTMLElement, layer: HTMLElement, names: string[], patterns: string[] | null): void => {
	const probe = document.createElement("span");
	layer.append(probe);

	const groups = names.flatMap((name, series) => {
		if (isMuted(figure, series)) return [];
		probe.setAttribute("style", inkOf(series));
		const pattern = patterns?.[series] ?? "none";
		return [{ name, colour: resolve(probe, "var(--_color)"), pattern, patterned: pattern !== "none" }];
	});

	probe.remove();
	warnAlike(figure, groups);
};
