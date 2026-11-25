// A column with `data-group` on a bar or column chart with one series: each bar gets the colour of its group, such as a team in the
// colour of its department. The group column is not a series: it has no bars and no numbers.
import { LIBRARY_NAME } from "../config";
import { groupColumn, groupOf } from "../shared/groups";
import type { ChartType, Row, Series } from "../types";

/**
 * Gives each row its group, and returns the series without the group column. A chart that cannot colour its bars by group, such
 * as a stacked one or one with several series, ignores the column, with a warning. A scatter chart reads its groups itself.
 */
export const readBarGroups = (figure: HTMLElement, kind: string, type: ChartType, rows: Row[], series: Series[]): Series[] => {
	const column = groupColumn(series);
	if (column < 0 || type.columns) return series;

	const stacked = figure.hasAttribute("data-chart-stack") || !!type.stack;
	const problem =
		type.legend !== "box"
			? `A ${kind} chart has no colour per group, so data-group does nothing.`
			: stacked
				? "A stacked chart has a colour per part, so data-group does nothing."
				: series.length > 2
					? "A chart with several series has a colour per series, so data-group does nothing."
					: null;

	if (problem) console.warn(`[${LIBRARY_NAME}] ${problem}`);

	for (const row of rows) {
		if (!problem) row.group = groupOf(row, column) || undefined;
		row.cells.splice(column, 1);

		// A row on its own is its first value, which may have been the group.
		if (row.cells[0]) Object.assign(row, row.cells[0]);
	}

	return series.filter((_one, index) => index !== column);
};

/** The names of the groups of the rows, in the order they first appear in the table; a row without a group has none. */
export const barGroupNames = (rows: Row[]): string[] => [...new Set(rows.flatMap((row) => (row.group ? [row.group] : [])))];
