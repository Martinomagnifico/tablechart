import { rectToBox, type Frame } from "./config";
import { resolveColor, round, roundNumbers, splitTopLevel, tag } from "./xml";
import { serializeBoxRect, serializeTextElement } from "./text";

interface InsetBorder {
	hex: string;
	alpha: number;
	width: number;
}

const SAMPLE_SHAPES: Record<string, string[]> = {
	line: ["x1", "y1", "x2", "y2"],
	path: ["d"],
	circle: ["cx", "cy", "r"],
	rect: ["x", "y", "width", "height", "rx", "ry"],
	polygon: ["points"],
	polyline: ["points"],
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Extracts an inset border from CSS `box-shadow: inset 0 0 0 <width> <color>` (used on low-contrast legend swatches). */
const parseInsetShadow = (boxShadow: string, cssScale: number): InsetBorder | null => {
	if (!boxShadow || boxShadow === "none") return null;

	for (const entry of splitTopLevel(boxShadow)) {
		if (!/\binset\b/.test(entry)) continue;
		const lengths = entry.match(/-?[\d.]+px/g) ?? [];
		const spread = Number.parseFloat(lengths[3] ?? lengths[2] ?? "0");
		if (!(spread > 0)) continue;

		const colorPart = entry.replace(/\binset\b/g, "").replace(/-?[\d.]+px/g, "").trim();
		const color = resolveColor(colorPart);
		if (!color) continue;

		return { hex: color.hex, alpha: color.alpha, width: round(spread * cssScale) };
	}

	return null;
};

/** Decodes an inline `url("data:image/svg+xml,...")` background image into standalone SVG shape markup plus its viewBox size. */
const decodeDataSvg = (backgroundImage: string): { width: number; height: number; body: string } | null => {
	const match = /url\(\s*(?:"data:image\/svg\+xml([^"]+)"|'data:image\/svg\+xml([^']+)'|data:image\/svg\+xml([^)]+))\s*\)/i.exec(backgroundImage);
	const payload = match?.[1] ?? match?.[2] ?? match?.[3];
	if (!payload) return null;

	const comma = payload.indexOf(",");
	if (comma < 0) return null;

	const header = payload.slice(0, comma);
	const raw = payload.slice(comma + 1);
	let decoded: string;
	try {
		decoded = header.includes(";base64") ? atob(raw) : decodeURIComponent(raw);
	} catch {
		return null;
	}

	const doc = new DOMParser().parseFromString(decoded, "image/svg+xml");
	const root = doc.documentElement;
	if (!root || root.localName !== "svg") return null;

	const viewBox = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
	const width = viewBox && viewBox.length === 4 ? viewBox[2] : Number.parseFloat(root.getAttribute("width") ?? "12") || 12;
	const height = viewBox && viewBox.length === 4 ? viewBox[3] : Number.parseFloat(root.getAttribute("height") ?? "12") || 12;

	const serializeNode = (element: Element): string => {
		const name = element.localName;
		if (name === "g") {
			const children = Array.from(element.children).map(serializeNode).filter(Boolean).join("");
			const transform = element.getAttribute("transform");
			return children ? tag("g", { transform: transform ? roundNumbers(transform) : undefined }, children) : "";
		}

		const allowed = SAMPLE_SHAPES[name];
		if (!allowed) return "";

		const attrs: Record<string, string | number | undefined> = {};
		for (const attr of allowed) {
			const value = element.getAttribute(attr);
			if (value !== null) attrs[attr] = roundNumbers(value);
		}

		const fillAttr = element.getAttribute("fill");
		if (fillAttr === "none") {
			attrs.fill = "none";
		} else if (fillAttr) {
			const fill = resolveColor(fillAttr);
			if (fill) {
				attrs.fill = fill.hex;
				if (fill.alpha < 1) attrs["fill-opacity"] = fill.alpha;
			}
		}

		const strokeAttr = element.getAttribute("stroke");
		if (strokeAttr && strokeAttr !== "none") {
			const stroke = resolveColor(strokeAttr);
			if (stroke) {
				attrs.stroke = stroke.hex;
				if (stroke.alpha < 1) attrs["stroke-opacity"] = stroke.alpha;
			}
		}

		for (const extra of ["stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "transform"]) {
			const value = element.getAttribute(extra);
			if (value !== null) attrs[extra] = roundNumbers(value);
		}

		return tag(name, attrs);
	};

	const body = Array.from(root.children).map(serializeNode).filter(Boolean).join("");
	return body ? { width, height, body } : null;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Serializes a `[data-box]` legend swatch (solid colour or decoded SVG pattern tile, plus optional inset border). */
const serializeSwatch = (item: Element, itemStyle: CSSStyleDeclaration, frame: Frame): string => {
	const beforeStyle = getComputedStyle(item, "::before");
	const swatchWidth = (Number.parseFloat(beforeStyle.width) || 0) * frame.cssScale;
	const swatchHeight = (Number.parseFloat(beforeStyle.height) || 0) * frame.cssScale;
	if (swatchWidth <= 0 || swatchHeight <= 0) return "";

	const itemBox = rectToBox(frame, item.getBoundingClientRect());
	const padLeft = (Number.parseFloat(itemStyle.paddingLeft) || 0) * frame.cssScale;
	const swatchX = itemBox.left + padLeft;
	const swatchY = (itemBox.top + itemBox.bottom - swatchHeight) / 2;
	const radius = Math.min((Number.parseFloat(beforeStyle.borderTopLeftRadius) || 0) * frame.cssScale, swatchWidth / 2, swatchHeight / 2);

	const fill = resolveColor(beforeStyle.backgroundColor);
	const border = parseInsetShadow(beforeStyle.boxShadow, frame.cssScale);
	const pattern = decodeDataSvg(beforeStyle.backgroundImage);
	const parts: string[] = [];

	if (fill) {
		parts.push(
			tag("rect", {
				x: swatchX,
				y: swatchY,
				width: swatchWidth,
				height: swatchHeight,
				rx: radius > 0 ? radius : undefined,
				fill: fill.hex,
				"fill-opacity": fill.alpha < 1 ? fill.alpha : undefined,
			}),
		);
	}

	if (pattern) {
		const clipId = frame.nextId("swatch");
		frame.defs.push(
			tag("clipPath", { id: clipId }, tag("rect", { x: swatchX, y: swatchY, width: swatchWidth, height: swatchHeight, rx: radius > 0 ? radius : undefined })),
		);
		const scaleX = swatchWidth / pattern.width;
		const scaleY = swatchHeight / pattern.height;
		parts.push(
			tag(
				"g",
				{ "clip-path": `url(#${clipId})` },
				tag("g", { transform: `translate(${round(swatchX)} ${round(swatchY)}) scale(${round(scaleX)} ${round(scaleY)})` }, pattern.body),
			),
		);
	}

	if (border) {
		const inset = border.width / 2;
		parts.push(
			tag("rect", {
				x: swatchX + inset,
				y: swatchY + inset,
				width: Math.max(0, swatchWidth - border.width),
				height: Math.max(0, swatchHeight - border.width),
				rx: radius > 0 ? Math.max(0, radius - inset) : undefined,
				fill: "none",
				stroke: border.hex,
				"stroke-opacity": border.alpha < 1 ? border.alpha : undefined,
				"stroke-width": border.width,
			}),
		);
	}

	return parts.join("");
};

/** Serializes a `<svg class="tablechart-sample">` line/area/scatter legend sample into the exported SVG coordinate space. */
const serializeSampleSvg = (sampleSvg: SVGSVGElement, frame: Frame): string => {
	const box = rectToBox(frame, sampleSvg.getBoundingClientRect());
	const width = box.right - box.left;
	const height = box.bottom - box.top;
	if (width <= 0 || height <= 0) return "";

	const viewBox = sampleSvg.viewBox.baseVal;
	const vbWidth = viewBox && viewBox.width > 0 ? viewBox.width : Number.parseFloat(sampleSvg.getAttribute("width") ?? "36") || 36;
	const vbHeight = viewBox && viewBox.height > 0 ? viewBox.height : Number.parseFloat(sampleSvg.getAttribute("height") ?? "12") || 12;
	const vbX = viewBox ? viewBox.x : 0;
	const vbY = viewBox ? viewBox.y : 0;

	const shapes: string[] = [];
	for (const child of Array.from(sampleSvg.children)) {
		const allowed = SAMPLE_SHAPES[child.localName];
		if (!allowed) continue;

		const style = getComputedStyle(child);
		if (style.display === "none" || style.visibility === "hidden" || !(Number.parseFloat(style.opacity) > 0)) continue;

		const attrs: Record<string, string | number | undefined> = {};
		for (const attr of allowed) {
			const value = child.getAttribute(attr);
			if (value !== null) attrs[attr] = roundNumbers(value);
		}

		const fill = resolveColor(style.fill);
		if (fill) {
			attrs.fill = fill.hex;
			const fillOpacity = round(fill.alpha * (Number.parseFloat(style.fillOpacity) || 1));
			if (fillOpacity < 1) attrs["fill-opacity"] = fillOpacity;
		} else {
			attrs.fill = "none";
		}

		const strokeWidth = Number.parseFloat(style.strokeWidth);
		const stroke = strokeWidth > 0 ? resolveColor(style.stroke) : null;
		if (stroke) {
			attrs.stroke = stroke.hex;
			const strokeOpacity = round(stroke.alpha * (Number.parseFloat(style.strokeOpacity) || 1));
			if (strokeOpacity < 1) attrs["stroke-opacity"] = strokeOpacity;
			attrs["stroke-width"] = round(strokeWidth);
			if (style.strokeDasharray && style.strokeDasharray !== "none") {
				attrs["stroke-dasharray"] = roundNumbers(style.strokeDasharray.replace(/px/g, ""));
			}
			if (style.strokeLinecap && style.strokeLinecap !== "butt") attrs["stroke-linecap"] = style.strokeLinecap;
			if (style.strokeLinejoin && style.strokeLinejoin !== "miter") attrs["stroke-linejoin"] = style.strokeLinejoin;
		}

		const opacity = Number.parseFloat(style.opacity);
		if (Number.isFinite(opacity) && opacity < 1) attrs.opacity = round(opacity);
		shapes.push(tag(child.localName, attrs));
	}

	if (!shapes.length) return "";
	const scaleX = width / vbWidth;
	const scaleY = height / vbHeight;
	const translateX = box.left - vbX * scaleX;
	const translateY = box.top - vbY * scaleY;
	const needsScale = Math.abs(scaleX - 1) > 0.005 || Math.abs(scaleY - 1) > 0.005;
	const transform = needsScale
		? `translate(${round(translateX)} ${round(translateY)}) scale(${round(scaleX)} ${round(scaleY)})`
		: `translate(${round(translateX)} ${round(translateY)})`;

	return tag("g", { transform }, shapes.join(""));
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Serializes `.tablechart-legend` (its optional frame, colour/pattern swatches, line samples and labels without button underlines). */
export const serializeLegend = (legend: Element, frame: Frame): string => {
	const legendStyle = getComputedStyle(legend);
	if (legendStyle.display === "none" || legendStyle.visibility === "hidden") return "";

	const legendOpacity = Number.parseFloat(legendStyle.opacity);
	if (!(legendOpacity > 0)) return "";

	const parts: string[] = [];
	const boxRect = serializeBoxRect(legend, legendStyle, frame);
	if (boxRect) parts.push(boxRect);

	for (const item of Array.from(legend.children)) {
		if (item.hasAttribute("data-waiting")) continue;
		const itemStyle = getComputedStyle(item);
		if (itemStyle.display === "none" || itemStyle.visibility === "hidden") continue;

		const itemOpacity = Number.parseFloat(itemStyle.opacity);
		if (!(itemOpacity > 0)) continue;

		const itemParts: string[] = [];
		const sampleSvg = item.querySelector<SVGSVGElement>(":scope > svg.tablechart-sample");
		if (sampleSvg) {
			const sample = serializeSampleSvg(sampleSvg, frame);
			if (sample) itemParts.push(sample);
		} else if (item.hasAttribute("data-box")) {
			const swatch = serializeSwatch(item, itemStyle, frame);
			if (swatch) itemParts.push(swatch);
		}

		// Legend buttons are not interactive in a standalone SVG, so drop link underlines while keeping line-through on muted items.
		const label = serializeTextElement(item, frame, { suppressUnderline: true, centeredLayer: false, includeBox: false, ignoreOpacity: true });
		if (label) itemParts.push(label);

		const joined = itemParts.join("");
		if (joined) parts.push(itemOpacity < 1 ? tag("g", { opacity: round(itemOpacity) }, joined) : joined);
	}

	const body = parts.join("");
	if (!body) return "";
	return legendOpacity < 1 ? tag("g", { opacity: round(legendOpacity) }, body) : body;
};
