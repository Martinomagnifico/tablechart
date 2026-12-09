// Which pattern each series gets: `data-pattern` on its column header first, then the order of `data-chart-patterns` or the `patterns` option.
import { LIBRARY_NAME } from "../chart/kit";
import type { Config } from "../chart/config";
import type { Series } from "../chart/public-types";

/** The built-in order: lines and dots by turns, so series next to each other differ most. */
export const PATTERN_ORDER = ["stripes", "dots", "backstripes", "rings", "cross"];

// The order asked for: on the figure or a parent, or else in the option. Null for no patterns.
const orderOf = (figure: HTMLElement, config: Config): string[] | null => {
	const asked = figure.closest("[data-chart-patterns]")?.getAttribute("data-chart-patterns");
	let value: Config["patterns"] = config.patterns;

	if (asked !== null && asked !== undefined) {
		try {
			value = asked.trim() === "" ? true : JSON.parse(asked);
		} catch {
			console.warn(`[${LIBRARY_NAME}] data-chart-patterns needs true, false or a JSON list, such as ["stripes", "dots"].`, figure);
		}
	}

	if (value === true) return PATTERN_ORDER;
	return Array.isArray(value) && value.length ? value : null;
};

/**
 * The pattern of each series, in order, or `none`; null if the chart has no patterns. A donut or pie has one per slice,
 * and a waterfall one per kind of column: rising, falling and total.
 */
export const patternsOf = (figure: HTMLElement, config: Config, series: Series[], kind: string, rows: number): string[] | null => {
	const order = orderOf(figure, config);
	const pick = (index: number) => (order ? order[index % order.length] : "none");

	if (kind === "donut" || kind === "pie") return order ? Array.from({ length: rows }, (_, index) => pick(index)) : null;
	if (kind === "waterfall") return order ? [0, 1, 2].map(pick) : null;

	// A line over the columns has its marker and dashes, so it gets no pattern.
	const patterns = series.map((one, index) => one.pattern ?? (one.chart ? "none" : pick(index)));
	return patterns.some((pattern) => pattern !== "none") ? patterns : null;
};
