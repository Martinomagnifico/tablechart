// The tooltip of a candlestick chart, as published: the candle nearest along the names, and its open, high, low and close with
// the names of their columns; the close with its change from the open.
import { rowAt, written } from "../kit";
import type { Data } from "../data";
import type { Area } from "../interaction/rows";
import type { TipRow } from "../interaction/tip-content";
import { CLOSE, OPEN, pricesAt } from "../readers/prices";
import type { Mark, Scene } from "../scene";

const CANDLE = /^(candle|wick-high|wick-low)\|/;

/** The box of a body or a wick. */
const areaOf = (mark: Mark): Area | null => {
	if (mark.kind === "box") return { left: mark.x, top: mark.y, right: mark.x + mark.width, bottom: mark.y + mark.height };
	if (mark.kind === "segment") return { left: mark.x1, top: Math.min(mark.y1, mark.y2), right: mark.x2, bottom: Math.max(mark.y1, mark.y2) };
	return null;
};

/** The box of each candle that shows, with its wick. */
export const candleAreas = (scene: Scene): Map<number, Area> => {
	const areas = new Map<number, Area>();

	for (const mark of scene.marks) {
		const area = CANDLE.test(mark.key) && mark.opacity && mark.source?.row !== undefined ? areaOf(mark) : null;
		if (!area || mark.source?.row === undefined) continue;
		const known = areas.get(mark.source.row) ?? area;
		areas.set(mark.source.row, { left: Math.min(known.left, area.left), top: Math.min(known.top, area.top), right: Math.max(known.right, area.right), bottom: Math.max(known.bottom, area.bottom) });
	}

	return areas;
};

export const candleAt = (scene: Scene, x: number, y: number): number | null => rowAt(candleAreas(scene), scene, x, y, false);

export const candleTip = (data: Data, row: number, { title }: { title: (row: number) => string }): TipRow | null => {
	const prices = pricesAt(data, row);
	if (!prices) return null;
	const locale = document.documentElement.lang || undefined;
	const percent = new Intl.NumberFormat(locale, { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 });
	const change = prices[OPEN] ? ` (${percent.format((prices[CLOSE] - prices[OPEN]) / prices[OPEN])})` : "";
	const lines = prices.map((price, series) => ({ name: data.series[series]?.name ?? "", value: `${written(price, data.formats[series])}${series === CLOSE ? change : ""}` }));
	return { title: title(row), lines };
};
