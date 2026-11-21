/** Patterns on columns, bars and slices. Imported as `@martinomagnifico/tablechart/patterns`, and added with `usePatterns(patterns)`. */
import { applyPatterns } from "./patterns/apply";
import { patternsOf } from "./patterns/order";
import type { Patterns } from "./patterns/hook";

export { PATTERN_ORDER } from "./patterns/order";

export const patterns: Patterns = { order: patternsOf, apply: applyPatterns };
