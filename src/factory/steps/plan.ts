// The steps of a chart (`data-fragment`), from the published plan: when each cell arrives, and in which slot of its step.
import type { StepPlan } from "../../js/show/steps";

/** The step of a cell: its own, else that of its series, else that of its row; null for a cell that is there from the start. */
export const cellStep = (plan: StepPlan, series: number, row: number): number | null =>
	plan.cells[row]?.[series]?.step ?? plan.series[series]?.step ?? plan.rows[row]?.step ?? null;

/** Its place among the cells of its step, so they still arrive one after the other. */
export const cellSlot = (plan: StepPlan, series: number, row: number): number => {
	const cell = plan.cells[row]?.[series];
	if (cell && cell.step !== null) return cell.slot;
	if (plan.series[series]?.step != null) return row;
	return plan.rows[row]?.slot ?? 0;
};

/** Whether a cell still waits, with `shown` steps taken. */
export const waitingAt =
	(plan: StepPlan, shown: number) =>
	(series: number, row: number): boolean => {
		const step = cellStep(plan, series, row);
		return step !== null && step >= shown;
	};

/** A name in the legend comes with its series, or with the first cell of its series that has a step of its own. */
export const legendWaits = (plan: StepPlan, series: number, shown: number): boolean => {
	const own = plan.cells.map((cells) => cells[series]?.step ?? Number.POSITIVE_INFINITY);
	const step = plan.series[series]?.step ?? Math.min(...own);
	return Number.isFinite(step) && step >= shown;
};
