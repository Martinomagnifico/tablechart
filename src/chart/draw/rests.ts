// Whether a value of a drawn type rests at its start.
import type { Ask } from "../data";

/** A value rests at its start before the build, while its series is off, and while it waits for its step. */
export const rests = (ask: Ask, series: number, row: number): boolean => ask.empty || ask.off.has(series) || !!ask.waiting?.(series, row);
