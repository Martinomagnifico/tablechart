// The groups of a chart: the names in the column whose header has `data-group`, such as "Predefined" and "Write-in".
import type { Row, Series } from "../types";

/** The column with `data-group`, or -1. */
export const groupColumn = (series: Series[]): number => series.findIndex((one) => one.group);

/** The group of a row: the text of its cell in the group column. */
export const groupOf = (row: Row, column: number): string => row.cells[column]?.raw ?? "";

/** The names of the groups, in the order they first appear in the table. */
export const groupsOf = (rows: Row[], column: number): string[] => (column < 0 ? [] : [...new Set(rows.map((row) => groupOf(row, column)))]);
