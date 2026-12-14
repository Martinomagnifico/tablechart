import { resolveOptions, type Frame, type SvgOptions } from "./config";
import { serializeLegend } from "./legend";
import { serializePlotSvg } from "./shapes";
import { serializeTextElement, serializeValuesLayer } from "./text";
import { escapeXml, resolveElementColor, round, tag } from "./xml";

export type { SvgOptions } from "./config";

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';

const resolveFigure = (target: Element): HTMLElement => {
	const figure = target.matches("figure[data-chart]") ? target : target.closest("figure[data-chart]") ?? target;
	return figure as HTMLElement;
};

const isElementVisible = (element: Element): boolean => {
	if (element.hasAttribute("data-hidden") || element.classList.contains("tablechart-probe")) return false;
	const style = getComputedStyle(element);
	return style.display !== "none" && style.visibility !== "hidden" && Number.parseFloat(style.opacity) > 0;
};

const titleOf = (figure: Element, plotSvg: SVGSVGElement): string => {
	const caption = figure.querySelector(":scope > figcaption");
	const text = caption?.textContent?.replace(/\s+/g, " ").trim() || plotSvg.getAttribute("aria-label")?.trim() || "";
	return text;
};

const filenameFor = (figure: Element, plotSvg: SVGSVGElement, given?: string): string => {
	const base = given?.trim();
	if (base) return base.endsWith(".svg") ? base : `${base}.svg`;

	const slug = titleOf(figure, plotSvg)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `${slug || "chart"}.svg`;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Serializes a rendered Tablechart figure into a self-contained, pure-vector SVG string. */
export const toSvg = (target: Element, options?: SvgOptions): string => {
	const figure = resolveFigure(target);
	const plot = figure.querySelector<HTMLElement>(":scope > .tablechart-plot") ?? figure.querySelector<HTMLElement>(".tablechart-plot");
	const plotSvg = plot?.querySelector<SVGSVGElement>(":scope > svg");
	if (!plot || !plotSvg) throw new Error("Tablechart SVG export: no rendered chart found.");

	const resolved = resolveOptions(options);
	const plotRect = plotSvg.getBoundingClientRect();
	const viewBox = plotSvg.viewBox.baseVal;
	const vbWidth = viewBox && viewBox.width > 0 ? viewBox.width : Number.parseFloat(plotSvg.getAttribute("width") ?? "") || plotRect.width || 1;
	const vbHeight = viewBox && viewBox.height > 0 ? viewBox.height : Number.parseFloat(plotSvg.getAttribute("height") ?? "") || plotRect.height || 1;

	const scaleX = plotRect.width > 0 ? plotRect.width / vbWidth : 1;
	const scaleY = plotRect.height > 0 ? plotRect.height / vbHeight : 1;
	const transformScale = plot.offsetWidth > 0 ? plotRect.width / plot.offsetWidth : scaleX;
	const cssScale = scaleX > 0 ? transformScale / scaleX : 1;

	const caption = resolved.title ? figure.querySelector(":scope > figcaption") : null;
	const legend = resolved.legend ? figure.querySelector(".tablechart-legend") : null;
	const valuesLayer = plot.querySelector(":scope > .tablechart-values");

	let minX = 0;
	let minY = 0;
	let maxX = vbWidth;
	let maxY = vbHeight;

	const includeElement = (element: Element | null): void => {
		if (!element || !isElementVisible(element)) return;
		const rect = element.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return;

		minX = Math.min(minX, (rect.left - plotRect.left) / scaleX);
		minY = Math.min(minY, (rect.top - plotRect.top) / scaleY);
		maxX = Math.max(maxX, (rect.right - plotRect.left) / scaleX);
		maxY = Math.max(maxY, (rect.bottom - plotRect.top) / scaleY);
	};

	includeElement(caption);
	includeElement(legend);
	if (valuesLayer) {
		for (const child of Array.from(valuesLayer.children)) includeElement(child);
	}

	const padding = Math.max(0, resolved.padding);
	const left = Math.floor(round(minX - padding));
	const top = Math.floor(round(minY - padding));
	const width = Math.ceil(round(maxX + padding)) - left;
	const height = Math.ceil(round(maxY + padding)) - top;
	let localId = 0;

	const frame: Frame = {
		plotLeft: plotRect.left,
		plotTop: plotRect.top,
		scaleX,
		scaleY,
		cssScale,
		offsetX: -left,
		offsetY: -top,
		width,
		height,
		prefix: resolved.prefix,
		defs: [],
		nextId: (kind) => `${resolved.prefix}-${kind}-${++localId}`,
	};

	const layers: string[] = [];

	if (resolved.background !== false) {
		const cssColor = typeof resolved.background === "string" ? resolved.background : "var(--_backdrop)";
		const background = resolveElementColor(figure, cssColor);
		if (background) {
			layers.push(
				tag("rect", {
					x: 0,
					y: 0,
					width,
					height,
					fill: background.hex,
					"fill-opacity": background.alpha < 1 ? background.alpha : undefined,
				}),
			);
		}
	}

	if (caption) {
		const captionMarkup = serializeTextElement(caption, frame, { suppressUnderline: false, centeredLayer: false, includeBox: true });
		if (captionMarkup) layers.push(captionMarkup);
	}

	const plotMarkup = serializePlotSvg(plotSvg, frame);
	if (plotMarkup) layers.push(plotMarkup);

	if (valuesLayer) {
		const valuesMarkup = serializeValuesLayer(valuesLayer, frame);
		if (valuesMarkup) layers.push(valuesMarkup);
	}

	if (legend) {
		const legendMarkup = serializeLegend(legend, frame);
		if (legendMarkup) layers.push(legendMarkup);
	}

	const body: string[] = [];
	if (!resolved.decorative) {
		const label = titleOf(figure, plotSvg);
		if (label) body.push(tag("title", {}, escapeXml(label)));
	}
	if (frame.defs.length) body.push(tag("defs", {}, frame.defs.join("")));
	body.push(...layers);

	const root = tag(
		"svg",
		{
			xmlns: "http://www.w3.org/2000/svg",
			viewBox: `0 0 ${width} ${height}`,
			width,
			height,
			role: resolved.decorative ? undefined : "img",
		},
		body.join(""),
	);

	return `${XML_HEADER}\n${root}`;
};

/** Exports a rendered Tablechart figure and triggers a browser `.svg` file download. */
export const downloadSvg = (target: Element, filename?: string, options?: SvgOptions): void => {
	const figure = resolveFigure(target);
	const plotSvg = figure.querySelector<SVGSVGElement>(".tablechart-plot > svg");
	const svg = toSvg(figure, options);
	const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
	const url = URL.createObjectURL(blob);

	const link = document.createElement("a");
	link.href = url;
	link.download = plotSvg ? filenameFor(figure, plotSvg, filename) : (filename ?? "chart.svg");
	document.body.append(link);
	link.click();
	link.remove();

	setTimeout(() => URL.revokeObjectURL(url), 0);
};

/** Bundled SVG exporter for `useSvg(svg)` in the core library. */
export const svg = { toSvg, downloadSvg };
