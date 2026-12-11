// Which step shows each row, column and annotation of a chart with `data-fragment`.
import { tableOf } from "../shared/table";

/** The steps of one chart: which step shows each row, column and annotation, and how many steps there are. */
export interface StepPlan {
	rows: { step: number | null; slot: number }[];
	series: { step: number | null }[];

	/** A cell on a step of its own, by row and then by column. */
	cells: { step: number | null; slot: number }[][];
	notes: { step: number | null; after: number }[];
	count: number;

	/** The `data-fragment-index` of each step, if it asked for one, so a presentation can make a fragment for each. */
	indexes: (string | null)[];
}

const ANNOTATIONS = ["axis-break", "trend", "bracket"];

// ---------------------------------------------------------------------------------------------------------------------------------

/**
 * `data-fragment` on the figure makes every row a step; on a row, a column header, a cell or an annotation, that one.
 * Rows with the same `data-fragment-index` share a step. A row without either is there from the start.
 * Cells without `data-fragment-index` go column by column, so one line is shown point by point before the next.
 * `together`, for a scatter chart: `data-fragment` on the figure brings all rows on one step, after the axes and a quadrant;
 * on the header with `data-group`, each group on its own step.
 */
export const planSteps = (figure: HTMLElement, together = false): StepPlan | null => {
	const everyRow = figure.hasAttribute("data-fragment");
	// Skip scanning every row and cell when the figure has no `data-fragment` anywhere.
	if (!everyRow && !figure.querySelector("[data-fragment]")) return null;
	const trs = Array.from(tableOf(figure)?.querySelectorAll("tbody tr") ?? []);
	const heads = Array.from(tableOf(figure)?.querySelector("thead tr:last-child")?.children ?? []).slice(1);

	const specs = Array.from(figure.querySelectorAll<HTMLElement>("[data-annotation]")).filter((spec) =>
		ANNOTATIONS.includes(spec.getAttribute("data-annotation") ?? "")
	);

	const asks = (element: Element) => element.hasAttribute("data-fragment");

	const tds = trs.map((tr) => Array.from(tr.querySelectorAll(":scope > td")));
	if (!everyRow && !trs.some(asks) && !heads.some(asks) && !tds.flat().some(asks) && !specs.some(asks)) return null;
	const groupColumn = together ? heads.findIndex((th) => th.hasAttribute("data-group") && asks(th)) : -1;
	if (together && !everyRow && groupColumn < 0) return null;

	const indexes: (string | null)[] = [];
	const byIndex = new Map<string, number>();
	const filled: number[] = [];

	const stepFor = (shared: string | null): number => {
		let step = shared !== null ? byIndex.get(shared) : undefined;

		if (step === undefined) {
			step = indexes.length;
			indexes.push(shared);
			filled.push(0);
			if (shared !== null) byIndex.set(shared, step);
		}

		return step;
	};

	// A row's slot is its place among the rows that arrive with it, so they still arrive one after the other.
	let unstepped = 0;

	// A donut's total is the central value, not a slice: it has no step of its own and comes with the last slice. A pie's is hidden.
	const donut = ["donut", "pie"].includes(figure.getAttribute("data-chart") ?? "");

	const middle = (tr: Element) => donut && tr.getAttribute("data-kind") === "total";

	// A scatter chart: one step for all its rows.
	const one = together && groupColumn < 0 ? stepFor(figure.getAttribute("data-fragment-index")) : -1;
	const byGroup = new Map<string, number>();

	const groupStep = (row: number): number => {
		const name = tds[row]?.[groupColumn]?.textContent?.trim() ?? "";
		const step = byGroup.get(name) ?? stepFor(null);
		byGroup.set(name, step);
		return step;
	};

	const rows = trs.map((tr, index) => {
		if (middle(tr)) return { step: null, slot: 0 };
		const shared = groupColumn >= 0 ? groupStep(index) : one;
		if (together) return { step: shared, slot: filled[shared]++ };
		if (!everyRow && !asks(tr)) return { step: null, slot: unstepped++ };
		const step = stepFor(tr.getAttribute("data-fragment-index"));
		return { step, slot: filled[step]++ };
	});

	const lastSlice = Math.max(-1, ...rows.map((row) => row.step ?? -1));

	if (lastSlice >= 0) {
		for (const [index, tr] of trs.entries()) if (middle(tr)) rows[index] = { step: lastSlice, slot: filled[lastSlice]++ };
	}

	const series = heads.map((th) => ({ step: asks(th) && !together ? stepFor(th.getAttribute("data-fragment-index")) : null }));
	const cells = tds.map((cellsOf) => cellsOf.map(() => ({ step: null as number | null, slot: 0 })));
	const columns = Math.max(0, ...tds.map((cellsOf) => cellsOf.length));

	for (let column = 0; column < columns; column++) {
		for (const [rowIndex, cellsOf] of tds.entries()) {
			const td = cellsOf[column];
			if (!td || !asks(td)) continue;
			const step = stepFor(td.getAttribute("data-fragment-index"));
			cells[rowIndex][column] = { step, slot: filled[step]++ };
		}
	}

	// An annotation arrives with the last step of the rows it is about, or on a step of its own.
	const notes = specs.map((spec) => {
		const read = (name: string, fallback: number) => {
			const asked = Number.parseInt(spec.getAttribute(name) ?? "", 10);
			return Number.isFinite(asked) ? asked - 1 : fallback;
		};

		const bracket = spec.getAttribute("data-annotation") === "bracket";
		const [from, to] = bracket ? [read("data-from", 0), read("data-to", rows.length - 1)] : [0, rows.length - 1];
		let step: number | null = null;

		for (let index = Math.min(from, to); index <= Math.max(from, to); index++) {
			for (const own of [rows[index]?.step ?? null, ...(cells[index] ?? []).map((cell) => cell.step)]) {
				if (own !== null && (step === null || own > step)) step = own;
			}
		}

		const seriesStep = series[read("data-series", 0)]?.step ?? null;
		if (seriesStep !== null && (step === null || seriesStep > step)) step = seriesStep;
		if (asks(spec)) step = stepFor(spec.getAttribute("data-fragment-index"));
		const after = step === null ? rows.length : rows.filter((row) => row.step === step).length;
		return { step, after };
	});

	return { rows, series, cells, notes, count: indexes.length, indexes };
};
