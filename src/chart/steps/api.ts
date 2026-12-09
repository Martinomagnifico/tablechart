// `figure.tablechart`: the same calls as in the published library, so a script or a presentation works with either.
import type { TablechartChart } from "../chart-api";
import type { Stepper } from "./stepper";

export interface ChartCalls {
	refresh: () => void;
	replay: () => void;
	reset: () => void;
	show: (now?: boolean) => void;
	hide: (now?: boolean) => void;
	destroy: () => void;
}

export const chartOf = (figure: HTMLElement, stepper: Stepper | null, calls: ChartCalls): TablechartChart => {
	const chart: TablechartChart = {
		figure,
		refresh: calls.refresh,
		replay: calls.replay,
		reset: calls.reset,
		show: calls.show,
		hide: calls.hide,
		next: () => stepper?.to(stepper.step + 1),
		previous: () => stepper?.to(stepper.step - 1),
		stepTo: (step) => stepper?.to(step),
		get step() {
			return stepper?.step ?? 0;
		},
		get steps() {
			return stepper?.count ?? 0;
		},
		get stepIndexes() {
			return stepper?.indexes ?? [];
		},
		destroy: () => {
			calls.destroy();
			if (figure.tablechart === chart) delete figure.tablechart;
		},
	};

	return chart;
};
