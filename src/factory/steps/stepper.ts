// A chart that steps (`data-fragment`): how many steps are shown, the Previous and Next buttons, and the `tablechart:step` event.
import type { Config } from "../../js/config";
import { animated } from "../../js/shared/settings";
import { makeControls, planSteps } from "../../js/show/steps";
import type { Arriving } from "../engine/step-move";
import { cellSlot, cellStep, legendWaits, waitingAt } from "./plan";

export interface Stepper {
	readonly step: number;
	readonly count: number;

	/** Per cell, whether it still waits; none while printing, where every step is shown. */
	waiting: () => ((series: number, row: number) => boolean) | undefined;

	/** Per cell, its slot if it arrives between step `from` and the step shown now. */
	arriving: (from: number) => Arriving;

	/** Shows the chart up to `step`, from 0 to `count`; `moved` gets the step before. */
	to: (step: number) => void;
	printing: (on: boolean) => void;
}

/** The steps of a chart with `data-fragment`, or null without; `moved` moves the chart from the step it had. */
export const stepperOf = (figure: HTMLElement, config: Config, legend: HTMLElement | null, moved: (from: number) => void): Stepper | null => {
	const plan = animated(figure, config) ? planSteps(figure) : null;
	if (!plan) return null;

	let step = 0;
	let printed = false;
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
		for (const [series, item] of Array.from(legend?.children ?? []).entries()) item.toggleAttribute("data-waiting", legendWaits(plan, series, step));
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
		waiting: () => (printed ? undefined : waitingAt(plan, step)),
		arriving: (from) => (series, row) => {
			const own = cellStep(plan, series, row);
			return own !== null && own >= from && own < step ? cellSlot(plan, series, row) : null;
		},
		to,
		printing: (on) => {
			printed = on;
		},
	};
};
