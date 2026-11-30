// The legend: a name per series with a sample of its mark, as toggles (`data-chart-legend="toggle"`) or only to read.
import type { Marker } from "../js/draw/markers";
import { inkOf } from "./charts/common";

const SVG = "http://www.w3.org/2000/svg";

/** A square, as for columns, bars and areas, or a line with the point of its series. */
export type Sample = "box" | Marker;

export interface LegendAsk {
	names: string[];
	samples: Sample[];

	/** Names that turn their series off and on; else the legend is only to read, and screen readers read the table. */
	toggles: boolean;
	press: (series: number) => void;
}

/** The point of a sample, as large as on the chart, in the middle of the 36 by 12 sample. */
const pointOf = (marker: Marker): string => {
	const kind = `class="tf-sample-point${marker.open ? " tf-open" : ""}"`;
	const corner = 3 * 1.2;
	if (marker.shape === "none") return "";
	if (marker.shape === "square") return `<rect ${kind} x="15.36" y="3.36" width="5.28" height="5.28"/>`;
	if (marker.shape === "diamond") return `<path ${kind} d="M18,${6 - corner}L${18 + corner},6L18,${6 + corner}L${18 - corner},6Z"/>`;
	return `<circle ${kind} cx="18" cy="6" r="3"/>`;
};

/** A line with its point, the point filled or open, as on the chart. */
const lineSample = (marker: Marker): SVGSVGElement => {
	const svg = document.createElementNS(SVG, "svg");
	svg.setAttribute("class", "tf-sample");
	svg.setAttribute("viewBox", "0 0 36 12");
	svg.setAttribute("aria-hidden", "true");
	svg.innerHTML = `<path class="tf-sample-line" d="M0 6H36"/>${pointOf(marker)}`;
	return svg;
};

export const makeLegend = ({ names, samples, toggles, press }: LegendAsk): HTMLElement => {
	const legend = document.createElement("div");
	legend.className = "tf-legend";

	if (!toggles) {
		legend.setAttribute("aria-hidden", "true");
		legend.inert = true;
	}

	names.forEach((name, series) => {
		const item = document.createElement(toggles ? "button" : "span");
		const sample = samples[series] ?? "box";
		item.style.cssText = inkOf(series);
		item.toggleAttribute("data-box", sample === "box");
		if (sample !== "box") item.append(lineSample(sample));
		item.append(name);

		if (item instanceof HTMLButtonElement) {
			item.type = "button";
			item.setAttribute("aria-pressed", "true");
			item.addEventListener("click", () => press(series));
		}

		legend.append(item);
	});

	return legend;
};

/** Shows which series are off, and which one is the last that is on. */
export const markLegend = (legend: HTMLElement, off: ReadonlySet<number>): void => {
	const items = Array.from(legend.children);
	const last = items.length - off.size === 1;

	items.forEach((item, series) => {
		if (!(item instanceof HTMLButtonElement)) return;
		item.setAttribute("aria-pressed", String(!off.has(series)));
		item.toggleAttribute("disabled", last && !off.has(series));
	});
};
