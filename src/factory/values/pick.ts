// Which values a chart shows, from `data-chart-values` or the `values` option.
import { type Config, LIBRARY_NAME } from "../../js/config";

const KEYS = ["first", "last", "highest", "lowest", "outliers"] as const;
const STACK = ["auto", "all", "parts", "total", "none"] as const;

export type Key = (typeof KEYS)[number];

export interface Pick {
	/** All values, only the important ones (none with no keys), or with `auto` all if they fit and else the important ones. */
	mode: "auto" | "all" | "set";
	keys: readonly Key[];

	/** In a stack: the numbers inside its parts, its total, both or none. */
	stack: (typeof STACK)[number];
}

export const AUTO: Pick = { mode: "auto", keys: KEYS, stack: "auto" };

export const pickOf = (figure: HTMLElement, config: Config): Pick => {
	const words = (figure.getAttribute("data-chart-values") ?? config.values).trim().toLowerCase().split(/\s+/).filter(Boolean);
	const known: readonly string[] = [...STACK, ...KEYS];
	const unknown = words.filter((word) => !known.includes(word));
	if (unknown.length) console.warn(`[${LIBRARY_NAME}] data-chart-values knows no "${unknown[0]}". It takes ${known.join(", ")}.`, figure);

	const keys = KEYS.filter((key) => words.includes(key));
	const stack = STACK.find((word) => words.includes(word)) ?? "auto";
	if (words.includes("all")) return { mode: "all", keys, stack };
	if (words.includes("none")) return { mode: "set", keys: [], stack };
	if (words.includes("auto") || !keys.length) return { mode: "auto", keys: keys.length ? keys : KEYS, stack };
	return { mode: "set", keys, stack };
};
