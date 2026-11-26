// Charts that fit in a box: a chart keeps its natural height, and gets lower only if its box would overflow.
import { LIBRARY_NAME } from "../config";
import { ceilingOf, setCeiling } from "../shared/ceiling";
import { debug } from "../shared/debug";
import { bottomOf, inFlow } from "../shared/flow";
import type { ChartState } from "../types";
import { rememberedOf } from "./chart-group";
import { layout } from "./layout";

// Each try lowers the charts by what is still too much; text that wraps can need a second one.
const TRIES = 4;

// Within a few pixels is the same row of the box.
const SAME_ROW = 4;

// ---------------------------------------------------------------------------------------------------------------------------------

/** A chart with one height at every width keeps it. */
const fixed = (figure: HTMLElement): boolean => !!getComputedStyle(figure).getPropertyValue("--tablechart-height").trim();

/** Renders a chart again, with the settings it was rendered with. */
const renderAgain = (figure: HTMLElement): void => {
	const remembered = rememberedOf(figure);
	if (remembered) layout(remembered.state, remembered.config);
};

const plotOf = (figure: HTMLElement): HTMLElement | null => rememberedOf(figure)?.state.plot ?? null;

/** The figures by row of the box: charts next to each other share a row, charts above each other each have one. */
const rowsOf = (figures: HTMLElement[]): HTMLElement[][] => {
	const placed = figures
		.map((figure) => ({ figure, top: plotOf(figure)?.getBoundingClientRect().top ?? 0 }))
		.sort((first, second) => first.top - second.top);

	const rows: HTMLElement[][] = [];
	let rowTop = Number.NEGATIVE_INFINITY;

	for (const { figure, top } of placed) {
		if (top - rowTop >= SAME_ROW) {
			rows.push([]);
			rowTop = top;
		}
		rows[rows.length - 1].push(figure);
	}

	return rows;
};

/** How far the content of a box runs past its padding, in layout pixels; `scrollHeight` leaves the bottom padding out. */
const overflowOf = (box: HTMLElement): number => {
	const style = getComputedStyle(box);
	const rect = box.getBoundingClientRect();
	const scale = box.offsetHeight ? rect.height / box.offsetHeight : 1;
	const inner = rect.bottom - (Number.parseFloat(style.borderBottomWidth) + Number.parseFloat(style.paddingBottom)) * scale;
	const children = Array.from(box.children).filter(inFlow);
	if (!children.length) return 0;
	return (Math.max(...children.map((child) => bottomOf(child, scale))) - inner) / scale;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Lowers the charts in `box` just enough for the box not to overflow, and gives a chart its natural height back if there is room.
 * Without `charts`, every chart in the box counts; without `height`, the height of the box.
 */
export const fitIn = (box: HTMLElement, charts?: ChartState[], height?: number): void => {
	// The box can be the figure itself, such as a square chart.
	const all = charts ? charts.map((state) => state.figure) : [box, ...Array.from(box.querySelectorAll<HTMLElement>("figure"))];
	const figures = all.filter((figure) => rememberedOf(figure) && (plotOf(figure)?.clientWidth ?? 0) > 0 && !fixed(figure));
	if (!figures.length) return;

	const overflow = () => (height === undefined ? overflowOf(box) : box.scrollHeight - height);

	// From the natural height, so a box that got more room gives it back.
	for (const figure of figures) {
		if (ceilingOf(figure) === undefined) continue;
		setCeiling(figure, null);
		renderAgain(figure);
	}

	const rows = rowsOf(figures);

	for (let tries = 0; tries < TRIES; tries++) {
		const over = overflow();
		if (over <= 1) return;

		const before = figures.map((figure) => plotOf(figure)?.offsetHeight ?? 0);

		// Charts next to each other get one ceiling; charts above each other share what is too much.
		for (const row of rows) {
			const tallest = Math.max(...row.map((figure) => plotOf(figure)?.offsetHeight ?? 0));
			const ceiling = Math.max(0, tallest - over / rows.length);

			for (const figure of row) {
				setCeiling(figure, ceiling);
				renderAgain(figure);
			}
		}

		// A chart that cannot get lower, such as a bar chart with many rows, stays as it is.
		if (figures.every((figure, index) => (plotOf(figure)?.offsetHeight ?? 0) === before[index])) break;
	}

	const left = overflow();
	if (debug.enabled && left > 1) console.warn(`[${LIBRARY_NAME}] The charts in this box cannot get low enough: ${Math.round(left)}px too high.`, box);
};
