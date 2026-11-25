// The bars of a chart with groups, in the colours of their groups; and the place in the table of every mark and number, so a move
// after a group is turned off matches each bar with itself rather than with the bar that took its place.
import { BAR_CLASS, VALUE_CLASS } from "../config";
import type { ChartState } from "../types";

/** Gives each bar, and its number, the colour of the group of its row. */
export const colourGroups = (state: ChartState): void => {
	const groups = state.groups ?? [];
	const grouped = !state.type.columns && groups.length > 1;
	const moved = state.rows.some((row, index) => row.index !== undefined && row.index !== index);

	for (const element of state.figure.querySelectorAll<HTMLElement | SVGElement>("[data-row]")) {
		if (element.closest("table")) continue;
		const row = state.rows[Number(element.dataset.row) - 1];
		if (moved && row?.index !== undefined) element.dataset.tableRow = String(row.index + 1);

		if (!grouped || !row?.group || !element.matches(`.${BAR_CLASS}, .${VALUE_CLASS}`)) continue;
		const index = groups.indexOf(row.group);
		element.dataset.groupIndex = String(index + 1);
		element.style.setProperty("--n", String(index));
		element.style.setProperty("--palette", `var(--tablechart-color-${index + 1})`);
	}
};
