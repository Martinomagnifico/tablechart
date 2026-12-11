/** Sentences that the author writes, filled with values from the table. Imported as `@martinomagnifico/tablechart/summary`. */
import { summaryDefaults } from "./config";
import { fill } from "./fill";
import { init } from "./init";

export type { SummaryConfig, SummaryWords } from "./config";
export { fill, init, summaryDefaults };

export const summary = { init, fill, defaults: summaryDefaults };
export const Summary = summary;
