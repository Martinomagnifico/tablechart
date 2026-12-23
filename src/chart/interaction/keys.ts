// The tooltip or crosshair by keyboard: the plot is in the tab order, and the arrow keys go from row to row, and on a crosshair from
// line to line. Home and End go to the first and last row, and Escape closes it.
import type { Scene } from "../scene";
import type { View } from "./attach";
import { type Area, heightsAt, rowOrder } from "./rows";

export interface KeyChart {
	figure: HTMLElement;
	plot: HTMLElement;

	/** The name of the plot for screen readers, which say how to use it. */
	label: string;

	/** Only while the chart leaves numbers out (`data-left-out`). */
	auto: boolean;
	scene: () => Scene | null;
	areas: (scene: Scene) => Map<number, Area>;
	rows: number;

	/** The rows go down, as on a bar chart; Up and Down move between lines, as on a crosshair. */
	across: () => boolean;
	lines: boolean;

	/** The rows go in the order of the table, as the slices round a ring. */
	slices: boolean;
	moving: () => boolean;
}

// The keys that go back or on, by whether the rows go down.
const BACK = { false: "ArrowLeft", true: "ArrowUp" } as const;
const ON = { false: "ArrowRight", true: "ArrowDown" } as const;

export const attachKeys = (chart: KeyChart, view: View): void => {
	const { figure, plot } = chart;
	plot.setAttribute("role", "group");
	plot.setAttribute("aria-label", chart.label);

	// In the tab order only while it shows values: with `auto`, while the chart leaves numbers out.
	const sync = () => {
		if (!chart.auto || figure.hasAttribute("data-left-out")) plot.tabIndex = 0;
		else plot.removeAttribute("tabindex");
	};

	sync();
	if (chart.auto) new MutationObserver(sync).observe(figure, { attributes: true, attributeFilter: ["data-left-out"] });

	// Slices go round the ring in the order of the table; rows along the names.
	const orderOf = (scene: Scene): number[] => (chart.slices ? [...chart.areas(scene).keys()].sort((one, other) => one - other) : rowOrder(chart.areas(scene), chart.across()));

	// The row the keys are on, and the series of the line across there, which stays on that line from row to row.
	let current: [number, number | null] | null = null;

	const show = (row: number, series: number | null = null): void => {
		const scene = chart.scene();
		const area = scene && chart.areas(scene).get(row);
		if (!scene || !area) return;
		const heights = heightsAt(scene, chart.rows, row);
		const [at, y] = heights.find((one) => one[0] === series) ?? heights[0] ?? [null, area.top];
		current = [row, at];
		view.show(row, y, area);
	};

	// The series of the next line above or below at the row; the same one if there is none.
	const nextLine = (scene: Scene, [row, series]: [number, number | null], down: boolean): number | null => {
		const heights = heightsAt(scene, chart.rows, row);
		const index = heights.findIndex((one) => one[0] === series);
		return heights[Math.min(Math.max(index + (down ? 1 : -1), 0), heights.length - 1)]?.[0] ?? series;
	};

	plot.addEventListener("keydown", (event) => {
		const scene = chart.scene();
		if (!scene || chart.moving() || event.altKey || event.ctrlKey || event.metaKey) return;

		// Escape counts as used only when a row was shown, so a presentation still gets the next one.
		if (event.key === "Escape") {
			if (current) event.preventDefault();
			current = null;
			return view.hide();
		}

		const across = chart.across();
		const order = orderOf(scene);
		const at = current ? order.indexOf(current[0]) : -1;
		const key = event.key;
		const upDown = key === "ArrowUp" || key === "ArrowDown";

		if (current && chart.lines && !across && upDown) show(current[0], nextLine(scene, current, key === "ArrowDown"));
		else if (key === "Home" || key === "End") show(order[key === "Home" ? 0 : order.length - 1], current?.[1]);
		else if (key === BACK[`${across}`]) show(order[Math.max(0, at < 0 ? order.length - 1 : at - 1)], current?.[1]);
		else if (key === ON[`${across}`]) show(order[Math.min(order.length - 1, at + 1)], current?.[1]);
		else return;

		event.preventDefault();
	});

	// Focus by the keyboard shows the row it was on, else the first; a click on the plot does not.
	plot.addEventListener("focus", () => {
		if (!plot.matches(":focus-visible")) return;
		const scene = chart.scene();
		const first = scene && orderOf(scene)[0];
		if (current) show(...current);
		else if (first !== null && first !== undefined) show(first);
	});

	plot.addEventListener("blur", () => {
		if (current && view.shown() !== null) view.hide();
	});
};
