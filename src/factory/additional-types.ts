// The additional chart types of the factory, which not every page needs, as published: `addType("scatter", scatter)`.
import type { Marker } from "../js/draw/markers";
import { pointsOf } from "./readers/points";
import { pricesOf } from "./readers/prices";
import { divergingOf } from "./readers/sides";
import { candlestickScene, MIN_BAND } from "./charts/candlestick";
import { candleAreas, candleAt, candleTip } from "./charts/candlestick-pointing";
import { candleCross } from "./charts/candlestick-cross";
import { SHAPES, scatterScene } from "./charts/scatter";
import { leavesNamesOut, markerAreas, markerAt, markerTip } from "./charts/scatter-pointing";
import type { Data } from "./data";
import type { FactoryType } from "./types/registry";

/** The entry for the size of a bubble: a small and a large circle, and the header of its column. Not a toggle, so screen readers skip it. */
const sizeEntry = (data: Data): HTMLElement | null => {
	const points = data.points;
	if (!points?.titles.size) return null;
	const item = document.createElement("span");
	item.dataset.size = "";
	// The colour of a series without a colour of the palette, as the markers have without groups.
	item.style.setProperty("--n", "0");
	item.setAttribute("aria-hidden", "true");
	item.innerHTML = '<svg class="tablechart-sample" data-size viewBox="0 0 24 12" aria-hidden="true"><circle cx="6" cy="8" r="2.6"/><circle cx="15.5" cy="6" r="4.8"/></svg><span></span>';
	const text = item.lastElementChild as HTMLElement;
	text.textContent = points.titles.size;
	if (points.keys.size && data.keyAttribute) text.setAttribute(data.keyAttribute, points.keys.size);
	return item;
};

/** A marker per row on two axes, a bubble with a third value, and a colour and shape per group. */
export const scatter: FactoryType = {
	scene: scatterScene,
	build: "rows",
	read: pointsOf,
	legendMore: sizeEntry,
	pointing: { rowAt: markerAt, areas: markerAreas, tip: markerTip, leavesOut: leavesNamesOut },
	sample: (series) => ({ shape: SHAPES[series % SHAPES.length], open: false, line: "none" }) as Marker & { line: string },
};

/** A candle per row from the open, high, low and close; the scale fits the prices and the axis is on. */
export const candlestick: FactoryType = {
	scene: candlestickScene,
	build: "rows",
	read: pricesOf,
	floats: true,
	axis: true,
	legend: false,
	minBand: MIN_BAND,
	// A candle has no numbers on it, so they are always left out, and the tooltip shows also with `auto`.
	pointing: { rowAt: candleAt, areas: candleAreas, tip: candleTip, leavesOut: () => true },
	crosshair: candleCross,
};

/** Answers on a scale as one bar per row around a line at zero: left, split across zero, or right; the bar chart of `bar`, always stacked. */
export const divergingFrom = (bar: FactoryType): FactoryType => ({ ...bar, read: divergingOf, stacked: true, mixes: false, twoAxes: false });
