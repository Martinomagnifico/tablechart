// A chart that steps (`data-fragment`): how many steps are shown, the Previous and Next buttons, and the `tablechart:step` event.
import type { Config } from "../config";
import { animated } from "../shared/settings";
import { makeControls } from "./controls";
import { planSteps } from "./plan-steps";
import type { Arriving } from "../engine/step-move";
import { cellSlot, cellStep, legendWaits, waitingAt } from "./plan";

export interface Stepper {
	readonly step: number;
	readonly count: number;

	/** The `data-fragment-index` of each step, or null for a step without one. */
	readonly indexes: (string | null)[];

	/** Per cell, whether it still waits; none while printing, where every step is shown. */
	waiting: () => ((series: number, row: number) => boolean) | undefined;

	/** Per cell, its slot if it arrives between step `from` and the step shown now. */
	arriving: (from: number) => Arriving;

	/** Shows the chart up to `step`, from 0 to `count`; `moved` gets the step before. */
	to: (step: number) => void;
	printing: (on: boolean) => void;
}

/**
 * The steps of a chart with `data-fragment`, or null without; `moved` moves the chart from the step it had. On a donut or pie,
 * `slices` has the row in the table of each slice, which the chart has as a series. `groupRows` (scatter) has the rows of each group, which arrive together.
 */
export const stepperOf = (figure: HTMLElement, config: Config, legend: HTMLElement | null, slices: number[] | undefined, groupRows: ((series: number) => number[]) | null, moved: (from: number) => void): Stepper | null => {
	const plan = animated(figure, config) ? planSteps(figure, !!groupRows) : null;
	if (!plan) return null;

	let step = 0;
	let printed = false;
	const cellOf = (series: number, row: number): [number, number] => (slices ? [0, slices[series]] : [series, row]);
	const itemWaits = (series: number): boolean => {
		if (slices) return waitingAt(plan, step)(...cellOf(series, 0));
		const rows = groupRows?.(series);
		return rows ? rows.length > 0 && rows.every((row) => waitingAt(plan, step)(series, row)) : legendWaits(plan, series, step);
	};
	figure.setAttribute("data-steps", "");

	const keys = figure.getAttribute("data-chart-keys");
	const labels = { previous: config.previouslabel, next: config.nextlabel, hint: config.stephint };
	const controls = config.controls ? makeControls(labels, { previous: keys && `${keys}-previous`, next: keys && `${keys}-next`, hint: keys && `${keys}-step` }, config.langattribute) : null;
	const buttons = Array.from(controls?.querySelectorAll("button") ?? []);

	// Under the plot and the legend, before the table.
	if (controls) figure.querySelector(":scope > table")?.before(controls);

	const mark = () => {
		const [previous, next] = buttons;
		if (previous) previous.disabled = step === 0;
		if (next) next.disabled = step === plan.count;
		for (const [series, item] of Array.from(legend?.children ?? []).entries()) item.toggleAttribute("data-waiting", itemWaits(series));
	};

	const to = (asked: number) => {
		const next = Math.min(Math.max(Math.round(asked), 0), plan.count);
		if (next === step) return;
		const from = step;
		step = next;
		mark();
		moved(from);
		figure.dispatchEvent(new CustomEvent("tablechart:step", { bubbles: true, detail: { step, steps: plan.count } }));
	};

	controls?.addEventListener("click", (event) => {
		const go = (event.target as Element).closest("button")?.dataset.go;
		if (go) to(step + (go === "next" ? 1 : -1));
	});

	mark();

	return {
		get step() {
			return step;
		},
		count: plan.count,
		indexes: plan.indexes,
		waiting: () => {
			const waits = waitingAt(plan, step);
			return printed ? undefined : (series, row) => waits(...cellOf(series, row));
		},
		arriving: (from) => (series, row) => {
			const own = cellStep(plan, ...cellOf(series, row));
			return own !== null && own >= from && own < step ? cellSlot(plan, ...cellOf(series, row)) : null;
		},
		to,
		printing: (on) => {
			printed = on;
		},
	};
};
