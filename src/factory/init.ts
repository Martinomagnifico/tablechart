// Making the charts of a page, as `init` and `create` of the published library, with the same ready signal.
import { type Config, defaultConfig } from "../js/config";
import { assignKeys } from "../js/build/read-table";
import { loadSources } from "../js/build/source";
import { readMarkdownRows } from "../js/build/sources";
import { debug } from "../js/shared/debug";
import type { TablechartChart, TablechartInstance } from "../js/show/init";
import { factory } from "./chart";
import { followScheme } from "./colours";

// Until the switch, a chart of the factory has `data-factory`; then the `selector` option.
const SELECTOR = "figure[data-factory]";
const READY = "data-tablechart-ready";

const configOf = (options: Partial<Config>): Config => {
	const config: Config = { ...defaultConfig, ...options };
	if (config.debug) debug.enabled = true;
	followScheme();
	return config;
};

/** The charts of `found`, once the data of those with `data-chart-src` has loaded; a figure whose data could not load shows a message. */
const make = async (found: HTMLElement[], config: Config): Promise<TablechartChart[]> => {
	const failed = await loadSources(found, config);
	const figures = found.filter((figure) => !failed.has(figure) && !figure.tablechart);
	readMarkdownRows(figures);
	assignKeys(figures, config.langattribute);
	return figures.flatMap((figure) => factory(figure, config) ?? []);
};

/** Makes a chart of one figure; returns the existing chart if there is one, or null without data. */
export const createFactory = async (element: HTMLElement, options: Partial<Config> = {}): Promise<TablechartChart | null> => {
	if (element.tablechart) return element.tablechart;
	const [chart] = await make([element], configOf(options));
	return chart ?? null;
};

let starting = 0;

/** Makes a chart of every figure in `root` that is not a chart yet. */
export const initFactory = async (options: Partial<Config> = {}, root: ParentNode = document): Promise<TablechartInstance> => {
	const config = configOf(options);
	starting += 1;
	document.documentElement.removeAttribute(READY);
	const found = Array.from(root.querySelectorAll<HTMLElement>(options.selector ?? SELECTOR)).filter((figure) => !figure.tablechart);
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
