/** Building blocks under `init()`: `prepare`, `build`, `layout`, then `setShown`. Imported as `@martinomagnifico/tablechart/core`. */
export { addType } from "./charts/registry";
export { usePatterns } from "./patterns/hook";
export { build, relabel, unbuild } from "./build/build";
export { layout } from "./layout/layout";
export { fitIn } from "./layout/fit";
export { fitAround } from "./show/fit-boxes";
export { setShown } from "./show/shown";
export { stepTo, type StepPlan } from "./show/steps";
export { listenToLegend, toggleGroup, toggleSeries } from "./show/toggle";
export { entranceOf, prepare } from "./show/init";
export { adoptTables, readMarkdownRows } from "./build/sources";
export { loadSources } from "./build/source";
export { assignKeys } from "./build/read-table";
export { checkContrast, checkTextContrast } from "./colour/contrast";

export {
	AT_ONCE_CLASS,
	type Config,
	defaultConfig,
	PLACED_CLASS,
	PLOT_CLASS,
	PRINTING_CLASS,
	QUEUED_CLASS,
	SHOWN_CLASS,
} from "./config";

export type { ChartState, ChartType, Row, Series } from "./types";
