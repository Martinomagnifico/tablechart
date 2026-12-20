// Making the charts of a page, as `init` and `create` of the published library, with the same ready signal.
import { type Config, defaultConfig, LIBRARY_NAME } from "./config";
import { assignKeys } from "./source/read-table";
import { loadSources } from "./source";
import { readWrappedTables } from "./source/dataframe";
import { adoptTables, readMarkdownRows } from "./source/sources";
import { debug } from "./shared/debug";
import type { TablechartChart, TablechartInstance } from "./chart-api";
import { makeChart } from "./chart";
import { followScheme } from "./colours";
import { startSummary } from "./summary-hook";

// A chart is an element with `data-chart` other than the header of a series, or what the `selector` option finds.
const SELECTOR = "[data-chart]:not(th)";
const READY = "data-tablechart-ready";

const configOf = (options: Partial<Config>): Config => {
	const config: Config = { ...defaultConfig, ...options };
	if (config.debug) debug.enabled = true;
	followScheme();
	startSummary();
	return config;
};

let warnedFigure = false;

const warnNotFigure = (figures: HTMLElement[]): void => {
	const other = figures.find((figure) => figure.tagName !== "FIGURE");
	if (warnedFigure || !other) return;
	warnedFigure = true;
	console.warn(`[${LIBRARY_NAME}] A chart is a <${other.tagName.toLowerCase()}>. Use a <figure> with a <figcaption>, so the chart has a title, also for screen readers.`, other);
};

/**
 * The charts of `found`, once the data of those with `data-chart-src` has loaded; a figure whose data could not load shows a message.
 * A Markdown table with chart attributes, or its caption, is first wrapped in a figure.
 */
const make = async (elements: HTMLElement[], config: Config): Promise<TablechartChart[]> => {
	const found = adoptTables(elements.filter((element) => !element.tablechart));
	warnNotFigure(found);
	readWrappedTables(found);
	const failed = await loadSources(found, config);
	const figures = found.filter((figure) => !failed.has(figure) && !figure.tablechart);
	readMarkdownRows(figures);
	assignKeys(figures, config.langattribute);
	return figures.flatMap((figure) => makeChart(figure, config) ?? []);
};

/** Makes a chart of one figure; returns the existing chart if there is one, or null without data. */
export const create = async (element: HTMLElement, options: Partial<Config> = {}): Promise<TablechartChart | null> => {
	if (element.tablechart) return element.tablechart;
	const [chart] = await make([element], configOf(options));
	return chart ?? null;
};

let starting = 0;

/** Makes a chart of every figure in `root` that is not a chart yet. */
export const init = async (options: Partial<Config> = {}, root: ParentNode = document): Promise<TablechartInstance> => {
	const config = configOf(options);
	starting += 1;
	document.documentElement.removeAttribute(READY);
	const found = Array.from(root.querySelectorAll<HTMLElement>(options.selector ?? SELECTOR)).filter((figure) => !figure.tablechart && figure.tagName !== "TH");
	const charts = await make(found, config);
	starting -= 1;

	// For a script that prints the page, such as to a PDF: every chart of every `init` is there.
	if (!starting) {
		document.documentElement.setAttribute(READY, "");
		document.dispatchEvent(new CustomEvent("tablechart:ready"));
	}

	return {
		charts,
		refresh: () => {
			for (const chart of charts) chart.refresh();
		},
		destroy: () => {
			for (const chart of charts) chart.destroy();
		},
	};
};
