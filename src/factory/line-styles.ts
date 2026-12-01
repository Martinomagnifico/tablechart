// The look of each line, as in the published library: `data-line` on its header first, then `data-chart-lines` or the `lines` option, or else rounds of six.
import type { LineStyle } from "../js/config";
import type { Series } from "../js/types";

// After six solid lines come six dashed ones, then dotted and dash-dot.
const ROUNDS = [null, "dashed", "dotted", "dash-dot"] as const;

interface Look {
	line?: Series["line"] | "solid";
	marker?: string;
	open?: boolean;
}

/** The series of a line or area chart with the look of each line and its point. */
export const withLineStyles = (figure: HTMLElement, series: Series[], option: LineStyle[] | null = null): Series[] => {
	const asked = figure.closest("[data-chart-lines]")?.getAttribute("data-chart-lines");
	let order: Look[] = (option ?? []) as Look[];

	try {
		if (asked) order = JSON.parse(asked);
	} catch {
		console.warn(`[Tablechart] data-chart-lines needs a JSON list, such as [{"marker":"none"}].`, figure);
	}

	return series.map((one, index): Series => {
		if (!order.length) return { ...one, line: one.line ?? ROUNDS[Math.floor(index / 6) % ROUNDS.length] };
		const look = order[index % order.length];
		const marker = look.marker || look.open !== undefined ? [look.marker, look.open ? "open" : "filled"].filter(Boolean).join(" ") : null;
		const line = one.line === null && look.line !== "solid" ? (look.line ?? null) : one.line;
		return { ...one, marker: one.marker ?? marker, line };
	});
};

/** The dashes of a line on the chart, as a style; the published variables set them. */
export const dashOf = (line: Series["line"]): string => {
	if (line === "dashed") return " --tf-dash: var(--tablechart-series-dash, 6 4);";
	if (line === "dotted") return " --tf-dash: var(--tablechart-series-dot, 0 4);";
	if (line === "dash-dot") return " --tf-dash: var(--tablechart-series-dash-dot, 6 4 0 4);";
	return "";
};
