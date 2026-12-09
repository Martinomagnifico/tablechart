/** Patterns on columns, bars and slices. Imported as `@martinomagnifico/tablechart/patterns`, and added with `usePatterns(patterns)`. */
import { applyPatterns, squareFor, tileFor } from "./apply";
import { patternsOf } from "./order";
import { paperPatterns } from "./paper";
import type { Patterns } from "./hook";

export { PATTERN_ORDER } from "./order";

export const patterns: Patterns = { order: patternsOf, apply: applyPatterns, tile: tileFor, square: squareFor, paper: paperPatterns };
