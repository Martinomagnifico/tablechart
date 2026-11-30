// Whether a chart has a legend, which kind, its samples and its place, from `data-chart-legend` and `data-chart-legend-place`.
import { markerOf } from "../js/draw/markers";
import type { Data } from "./data";
import type { Sample } from "./legend";

export interface LegendChoice {
	toggles: boolean;
	samples: Sample[];
	place: "below" | "top" | "inside";
}

/**
 * A legend for more than one series, unless `data-chart-legend="false"`; with `toggle`, its names turn series off and on.
 * Lines and areas have one too until their names can go at the ends of the lines, as in the published library.
 */
export const legendOf = (figure: HTMLElement, data: Data, kind: string): LegendChoice | null => {
	const asked = figure.getAttribute("data-chart-legend");
	if (data.series.length < 2 || asked === "false") return null;

	const lines = kind === "line";
	const samples = data.series.map((_one, series): Sample => (lines ? markerOf(data.series, series) : "box"));
	const placeAsked = figure.getAttribute("data-chart-legend-place")?.trim();
	const place = placeAsked === "top" || placeAsked === "inside" ? placeAsked : "below";
	return { toggles: asked === "toggle", samples, place };
};
