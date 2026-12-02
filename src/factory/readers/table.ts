// Where the table and the summary of a chart are shown, on screen and on paper: attributes on the figure, as in the published library.
import type { Config } from "../../js/config";
import type { Data } from "../data";
import type { Scene, Text } from "../scene";

const PLACES = ["never", "auto", "print", "always"];

const placeOf = (figure: HTMLElement, attribute: string, option: string): string => {
	const asked = figure.getAttribute(attribute);
	return asked && PLACES.includes(asked) ? asked : option;
};

/** From `data-chart-table` and `data-chart-summary`, or the options; a table with more values than `tablelimit` is too long for `auto`. */
export const showTable = (figure: HTMLElement, data: Data, config: Config): void => {
	const table = placeOf(figure, "data-chart-table", config.table);

	if (table === "never") figure.removeAttribute("data-table");
	else figure.setAttribute("data-table", table);

	figure.setAttribute("data-summary", placeOf(figure, "data-chart-summary", config.summary));
	figure.toggleAttribute("data-long", data.names.length * data.series.length > config.tablelimit);
};

export interface ShownAsk {
	off: ReadonlySet<number>;
	waiting?: (series: number, row: number) => boolean;
}

/** Whether `scene` has no number for a value of a series that is on; the total of a stack with one part says the same as that part. */
export const leavesOut = (scene: Scene, data: Data, { off, waiting }: ShownAsk): boolean => {
	// A number on a step line stands for all rows up to `until`.
	const keysOf = ({ key, row, source, until }: Text): string[] =>
		until === undefined ? [key] : Array.from({ length: until - row + 1 }, (_one, index) => `value|${source?.series}|${row + index}`);
	const shown = new Set(scene.marks.flatMap((mark) => (mark.kind === "text" && mark.opacity > 0 ? keysOf(mark) : [])));
	const isOn = (series: number, row: number): boolean => data.values[series][row] !== null && !off.has(series) && !waiting?.(series, row);
	const isAlone = (series: number, row: number): boolean => data.values.every((values, other) => other === series || !isOn(other, row) || !values[row]);

	return data.values.some((values, series) =>
		values.some((_value, row) => isOn(series, row) && !shown.has(`value|${series}|${row}`) && !(shown.has(`total|${row}`) && isAlone(series, row)))
	);
};
