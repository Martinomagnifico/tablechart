// The legend: a name per series with a sample of its mark, as toggles (`data-chart-legend="toggle"`) or only to read.
import type { Marker } from "../js/draw/markers";
import { inkInline } from "./charts/common";

const SVG = "http://www.w3.org/2000/svg";

/** A square, as for columns, bars and areas, or a line with the point and the dashes of its series. */
export type Sample = "box" | (Marker & { line?: string | null });

// The dashes of a sample, shorter than on the chart, as in the published library.
const SAMPLE_DASHES: Record<string, string> = { dashed: "4 2.5", dotted: "0 3", "dash-dot": "4 4 0 4" };

export interface LegendAsk {
	names: string[];
	samples: Sample[];

	/** The translation key of each name, and the attribute it is in, so a translation script finds the name. */
	keys?: (string | null)[];
	keyAttribute?: string;

	/** Names that turn their series off and on; else the legend is only to read, and screen readers read the table. */
	toggles: boolean;
	press: (series: number) => void;
}

/** The point of a sample, as large as on the chart, in the middle of the 36 by 12 sample. */
const pointOf = (marker: Marker): string => {
	const kind = `class="tablechart-sample-point"${marker.open ? " data-open" : ""}`;
	const corner = 3 * 1.2;
	if (marker.shape === "none") return "";
	if (marker.shape === "square") return `<rect ${kind} x="15.36" y="3.36" width="5.28" height="5.28"/>`;
	if (marker.shape === "diamond") return `<path ${kind} d="M18,${6 - corner}L${18 + corner},6L18,${6 + corner}L${18 - corner},6Z"/>`;
	return `<circle ${kind} cx="18" cy="6" r="3"/>`;
};

/** A line with its point, the point filled or open, as on the chart. */
export const lineSample = (marker: Marker & { line?: string | null }): SVGSVGElement => {
	const svg = document.createElementNS(SVG, "svg");
	svg.setAttribute("class", "tablechart-sample");
	svg.setAttribute("viewBox", "0 0 36 12");
	svg.setAttribute("aria-hidden", "true");
	const dashes = marker.line && SAMPLE_DASHES[marker.line] ? ` stroke-dasharray="${SAMPLE_DASHES[marker.line]}"${marker.line === "dash-dot" ? ' stroke-dashoffset="2"' : ""}` : "";
	svg.innerHTML = `<path class="tablechart-sample-line" d="M0 6H36"${dashes}/>${pointOf(marker)}`;
	return svg;
};

export const makeLegend = ({ names, samples, toggles, press, keys, keyAttribute }: LegendAsk): HTMLElement => {
	const legend = document.createElement("div");
	legend.className = "tablechart-legend";

	if (!toggles) {
		legend.setAttribute("aria-hidden", "true");
		legend.inert = true;
	}

	names.forEach((name, series) => {
		const item = document.createElement(toggles ? "button" : "span");
		const sample = samples[series] ?? "box";
		item.dataset.series = String(series + 1);
		item.style.cssText = inkInline(series);
		item.toggleAttribute("data-box", sample === "box");
		if (sample !== "box") item.append(lineSample(sample));
		// In a span of its own, so a translation script that changes it leaves the sample.
		const text = document.createElement("span");
		text.textContent = name;
		const key = keys?.[series];
		if (key && keyAttribute) text.setAttribute(keyAttribute, key);
		item.append(text);

		if (item instanceof HTMLButtonElement) {
			item.type = "button";
			item.setAttribute("aria-pressed", "true");
			item.addEventListener("click", () => press(series));
		}

		legend.append(item);
	});

	return legend;
};

/** The names of the legend again, such as after a translation. */
export const renameLegend = (legend: HTMLElement, names: string[]): void => {
	for (const [series, item] of Array.from(legend.children).entries()) {
		const text = item.querySelector(":scope > span");
		if (text && names[series] !== undefined && text.textContent !== names[series]) text.textContent = names[series];
	}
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
