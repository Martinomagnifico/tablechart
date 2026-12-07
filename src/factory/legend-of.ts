// Whether a chart has a legend, which kind, its samples and its place, from `data-chart-legend` and `data-chart-legend-place`.
import { markerOf } from "../js/draw/markers";
import type { Config } from "../js/config";
import { shapeOf } from "../js/shared/settings";
import type { Data } from "./data";
import type { Sample } from "./legend";
import type { Pick } from "./values/pick";
import type { FactoryType } from "./types/registry";

export interface LegendChoice {
	toggles: boolean;
	samples: Sample[];
	place: "below" | "top" | "inside";
}

/** The sample of each series, as in a legend or a tooltip: a box, or a line with its point and dashes. */
export const samplesOf = (figure: HTMLElement, data: Data, type: FactoryType, pick: Pick, config: Config): Sample[] => {
	// A line over columns has a line as its sample too, with its marker counted among the lines.
	const lines = type.lines === "line" ? data.series : data.series.filter((one) => one.chart === "line");

	// A step line has no points, and neither has a line without values.
	const bare = shapeOf(figure, config) === "step" || (pick.mode === "set" && !pick.keys.length && !data.pinned?.includes(true));
	if (type.sample) return data.series.map((_one, series) => type.sample?.(series) ?? "box");
	return data.series.map((one): Sample => (lines.includes(one) ? { ...markerOf(lines, lines.indexOf(one)), ...(bare ? { shape: "none" as const } : {}), line: one.line } : "box"));
};

/**
 * A legend for more than one series, unless `data-chart-legend="false"`; with `toggle`, its names turn series off and on.
 * As in the published library, lines and areas without `data-chart-legend` have their names at the ends of the lines instead.
 */
export const legendOf = (figure: HTMLElement, data: Data, type: FactoryType, twoAxes: boolean, pick: Pick, config: Config): LegendChoice | null => {
	// The `legend` option counts as the attribute: true as present, "toggle" as toggle.
	const option = config.legend === "toggle" ? "toggle" : config.legend ? "" : null;
	const asked = figure.getAttribute("data-chart-legend") ?? option;
	if (data.series.length < 2 || asked === "false" || type.kinds || type.legend === false) return null;

	// Lines and areas have their names at the ends of the lines, unless a legend is asked for or they have two axes.
	if (type.lines && asked === null && !twoAxes) return null;

	const samples = samplesOf(figure, data, type, pick, config);
	const placeAsked = (figure.getAttribute("data-chart-legend-place") ?? config.legendPlace)?.trim();
	const place = placeAsked === "top" || placeAsked === "inside" ? placeAsked : "below";
	return { toggles: asked === "toggle", samples, place };
};
