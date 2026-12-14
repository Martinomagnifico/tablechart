// How a bar or diverging chart squeezes under a height ceiling (`data-chart-fit` or `data-chart-fit="fill"`):
// first less space between bars (`barfill` towards 0.85), then thinner bars down to 4px, then smaller/fewer numbers and names.
import { GAP, GROUP, SINGLE } from "./group";

// The thinnest a bar may get under a ceiling, in pixels, matching the candlestick chart.
export const MIN_BAR = 4;

// The most of a row's band that bars may take before thinning.
export const MAX_BAR_FILL = 0.85;

// Numbers scale down to half their size before less important ones are left out.
export const MIN_VALUE_FIT = 0.5;

/** The least band height (in pixels) a row of `bars` needs so no bar gets thinner than `MIN_BAR`. */
export const minBarBand = (bars: number): number =>
	bars <= 1 ? MIN_BAR / MAX_BAR_FILL : (MIN_BAR * (bars + (bars - 1) * GAP)) / MAX_BAR_FILL;

/** The fill share (`barfill` -> 0.85 for one bar/stack, 0.7 -> 0.85 for a group) that keeps bar thickness as long as possible. */
export const squeezeFill = (band: number, naturalBand: number, bars: number, baseSingle = SINGLE): { single: number; group: number } => {
	if (band <= 0 || band >= naturalBand) return { single: baseSingle, group: GROUP };
	const share = (base: number) => Math.min(Math.max((naturalBand * base) / band, base), MAX_BAR_FILL);
	return bars <= 1 ? { single: share(baseSingle), group: GROUP } : { single: baseSingle, group: share(GROUP) };
};

/** The size share (`0.5..1`) of numbers so adjacent rows' numbers fit without touching; steps of 0.05. */
export const barValueFit = (band: number, bars: number, height: number): number => {
	if (!height || band <= 0) return 1;
	const room = bars > 1 ? band / bars : band;
	const needed = room / (height * 1.05);
	if (needed >= 1) return 1;
	return Math.max(MIN_VALUE_FIT, Math.floor(needed * 20) / 20);
};
