// The key of each series in a tooltip, with its colours read from the chart, as the tooltip is a child of the body.
import { inkInline } from "../charts/common";
import type { BorderInks } from "../border-inks";
import type { Sample } from "../legend";
import { inkCss } from "../render/draw";
import type { TipKey } from "./tip-content";
import { cssVar } from "../shared/settings";

export interface KeyAsk {
	layer: HTMLElement;
	samples: Sample[];
	borders?: BorderInks;

	/** Whether a series has a border, such as a column with too little contrast; not a line or a pattern. */
	bordered: (series: number) => boolean;
	legend: HTMLElement | null;
}

/** The colour of a series as a value that works outside the chart, read from a hidden element of that series. */
const colourOf = (layer: HTMLElement, series: number): string => {
	const probe = document.createElement("span");
	probe.className = "tablechart-probe";
	probe.dataset.series = String(series + 1);
	probe.style.cssText = inkInline(series);
	layer.append(probe);
	const colour = cssVar(probe, "--_color");
	probe.remove();
	return colour;
};

export const tipKeyOf = ({ layer, samples, borders, bordered, legend }: KeyAsk, series: number): TipKey => {
	const ink = bordered(series) ? borders?.inks[series] : undefined;
	const square = (legend?.children[series] as HTMLElement | undefined)?.style.getPropertyValue("--_square") || undefined;
	return { sample: samples[series] ?? "box", color: colourOf(layer, series), border: ink ? inkCss(ink) : undefined, square };
};
