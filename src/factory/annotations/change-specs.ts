// Trend arrows and brackets, as the author wrote them in `.chart-annotations`: both show the change from one value to another.

export interface ChangeSpec {
	kind: "trend" | "bracket";

	/** The series it uses, from 0 (`data-series`); else the first that is on. */
	series: number | null;

	/** The rows it goes from and to, from 0 (`data-from`, `data-to`, from 1); the first and the last without. */
	from: number | null;
	to: number | null;

	/** Where the label of a trend is along its arrow, from 0 to 1 (`data-at`). */
	at: number;

	/** Over how many years a trend goes (`data-years`), for the yearly rate; null without. */
	years: number | null;

	classes: string;

	/** The label, maybe with `{value}`; and a caption above it (a child with the class `tablechart-caption`). */
	text: string;
	caption: string;
}

const CAPTION = ".tablechart-caption";

const tidy = (text: string | null): string => (text ?? "").trim().replace(/\s+/g, " ");

const rowOf = (spec: HTMLElement, name: string): number | null => {
	const row = Number.parseInt(spec.getAttribute(name) ?? "", 10);
	return Number.isFinite(row) ? row - 1 : null;
};

/** The label without its caption. */
const labelOf = (spec: HTMLElement): string => {
	if (!spec.querySelector(CAPTION)) return tidy(spec.textContent);
	const copy = spec.cloneNode(true) as HTMLElement;
	copy.querySelectorAll(CAPTION).forEach((caption) => caption.remove());
	return tidy(copy.textContent);
};

/** The trend arrows and brackets of a figure, in their order there. */
export const changesOf = (figure: HTMLElement): ChangeSpec[] =>
	Array.from(figure.querySelectorAll<HTMLElement>(':scope > .chart-annotations > :is([data-annotation="trend"], [data-annotation="bracket"])')).map((spec) => {
		const series = Number(spec.getAttribute("data-series"));
		const at = Number.parseFloat(spec.getAttribute("data-at") ?? "");
		const years = Number.parseFloat(spec.getAttribute("data-years") ?? "");

		return {
			kind: spec.getAttribute("data-annotation") === "trend" ? "trend" : "bracket",
			series: series >= 1 ? series - 1 : null,
			from: rowOf(spec, "data-from"),
			to: rowOf(spec, "data-to"),
			at: Number.isFinite(at) ? Math.min(Math.max(at, 0), 1) : 0.5,
			years: Number.isFinite(years) && years > 0 ? years : null,
			classes: spec.className,
			text: labelOf(spec),
			caption: tidy(spec.querySelector(CAPTION)?.textContent ?? null),
		};
	});
