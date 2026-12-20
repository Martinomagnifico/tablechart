import { textColourOf } from "../chart/colour/core/rgb";
import { rectToBox, type Box, type Frame } from "./config";
import { escapeXml, fontMetrics, parseInsetClip, resolveColor, round, splitTopLevel, tag } from "./xml";

interface Halo {
	hex: string;
	alpha: number;
	width: number;
}

interface TextRun {
	text: string;
	box: Box;
	style: CSSStyleDeclaration;
}

const SKIP_TAGS = new Set(["svg", "script", "style"]);

// ---------------------------------------------------------------------------------------------------------------------------------

/** Extracts the computed rotation angle in degrees, ignoring Safari's 0.02deg halo workaround. */
const rotationOf = (style: CSSStyleDeclaration): number => {
	const transform = style.transform;
	if (!transform || transform === "none") return 0;

	const match = /^matrix\(([^)]+)\)$/.exec(transform);
	if (!match) return 0;

	const [cos, sin] = match[1].split(",").map(Number);
	const degrees = (Math.atan2(sin, cos) * 180) / Math.PI;
	return Math.abs(degrees) < 0.1 ? 0 : degrees;
};

/** Parses the first entry of a CSS `text-shadow` ring into a vector stroke halo. */
const parseHalo = (style: CSSStyleDeclaration, cssScale: number): Halo | null => {
	const shadow = style.textShadow;
	if (!shadow || shadow === "none") return null;

	const first = splitTopLevel(shadow)[0];
	if (!first) return null;

	const lengths = first.match(/-?[\d.]+px/g) ?? [];
	const offsetX = Number.parseFloat(lengths[0] ?? "0");
	const offsetY = Number.parseFloat(lengths[1] ?? "0");
	const radius = Math.hypot(offsetX, offsetY);
	if (!(radius > 0)) return null;

	const colorPart = first.replace(/-?[\d.]+px/g, "").trim();
	const color = resolveColor(colorPart);
	if (!color) return null;

	return { hex: color.hex, alpha: color.alpha, width: round(radius * 2 * cssScale) };
};

const fontAttrs = (style: CSSStyleDeclaration, cssScale: number, suppressUnderline: boolean): Record<string, string | number | undefined> => {
	const size = (Number.parseFloat(style.fontSize) || 16) * cssScale;
	const attrs: Record<string, string | number | undefined> = {
		// Single quotes avoid `&quot;` entities that some standalone SVG viewers fail to parse in `font-family`.
		"font-family": style.fontFamily.replace(/"/g, "'"),
		"font-size": round(size),
	};

	if (style.fontWeight && style.fontWeight !== "400" && style.fontWeight !== "normal") attrs["font-weight"] = style.fontWeight;
	if (style.fontStyle && style.fontStyle !== "normal") attrs["font-style"] = style.fontStyle;

	const spacing = Number.parseFloat(style.letterSpacing);
	if (Number.isFinite(spacing) && spacing !== 0) attrs["letter-spacing"] = round(spacing * cssScale);

	const decoration = style.textDecorationLine;
	if (decoration.includes("line-through")) attrs["text-decoration"] = "line-through";
	else if (!suppressUnderline && decoration.includes("underline")) attrs["text-decoration"] = "underline";

	return attrs;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Emits a `<rect>` for an HTML element's background and/or border (such as `.tablechart-badge` or a framed legend). */
export const serializeBoxRect = (element: Element, style: CSSStyleDeclaration, frame: Frame): string => {
	const fill = resolveColor(style.backgroundColor);
	const borderWidth = (Number.parseFloat(style.borderTopWidth) || 0) * frame.cssScale;
	const borderStyle = style.borderTopStyle;
	const stroke = borderWidth > 0 && borderStyle !== "none" ? resolveColor(style.borderTopColor) : null;
	if (!fill && !stroke) return "";

	const box = rectToBox(frame, element.getBoundingClientRect());
	const inset = stroke ? borderWidth / 2 : 0;
	const width = box.right - box.left - inset * 2;
	const height = box.bottom - box.top - inset * 2;
	if (width <= 0 || height <= 0) return "";

	const radius = (Number.parseFloat(style.borderTopLeftRadius) || 0) * frame.cssScale;
	const attrs: Record<string, string | number | undefined> = {
		x: box.left + inset,
		y: box.top + inset,
		width,
		height,
		rx: radius > 0 ? Math.min(radius, width / 2, height / 2) : undefined,
		fill: fill ? fill.hex : "none",
		"fill-opacity": fill && fill.alpha < 1 ? fill.alpha : undefined,
	};

	if (stroke) {
		attrs.stroke = stroke.hex;
		if (stroke.alpha < 1) attrs["stroke-opacity"] = stroke.alpha;
		attrs["stroke-width"] = round(borderWidth);
	}

	return tag("rect", attrs);
};

// ---------------------------------------------------------------------------------------------------------------------------------

const isHiddenNode = (element: Element): boolean => {
	if (SKIP_TAGS.has(element.localName)) return true;
	if (element.classList.contains("tablechart-sr") || element.classList.contains("tablechart-probe")) return true;
	const style = getComputedStyle(element);
	return style.display === "none" || style.visibility === "hidden" || !(Number.parseFloat(style.opacity) > 0);
};

/** Splits a multi-line `Text` node into one visual run per wrapped line via Range measurements. */
const splitWrappedText = (node: Text, style: CSSStyleDeclaration, frame: Frame): TextRun[] => {
	const raw = node.data;
	const range = document.createRange();
	const runs: TextRun[] = [];
	let lineStart = -1;
	let lineEnd = -1;
	let lineTop = Number.NaN;

	const flush = (): void => {
		if (lineStart < 0 || lineEnd <= lineStart) return;
		let start = lineStart;
		let end = lineEnd;
		while (start < end && /\s/.test(raw[start])) start++;
		while (end > start && /\s/.test(raw[end - 1])) end--;
		if (start >= end) return;

		range.setStart(node, start);
		range.setEnd(node, end);
		const rect = range.getBoundingClientRect();
		if (rect.width > 0 && rect.height > 0) {
			runs.push({ text: raw.slice(start, end), box: rectToBox(frame, rect), style });
		}
	};

	for (let index = 0; index < raw.length; index++) {
		if (/\s/.test(raw[index])) {
			if (lineStart >= 0) lineEnd = index + 1;
			continue;
		}

		range.setStart(node, index);
		range.setEnd(node, index + 1);
		const rect = range.getBoundingClientRect();
		if (rect.width <= 0 && rect.height <= 0) continue;

		if (lineStart < 0) {
			lineStart = index;
			lineEnd = index + 1;
			lineTop = rect.top;
		} else if (Math.abs(rect.top - lineTop) > Math.max(4, rect.height * 0.45)) {
			flush();
			lineStart = index;
			lineEnd = index + 1;
			lineTop = rect.top;
		} else {
			lineEnd = index + 1;
		}
	}

	flush();
	return runs;
};

/** Walks all visible `Text` descendants of `root`, returning measured visual runs in SVG coordinates. */
const extractRuns = (root: Element, frame: Frame): TextRun[] => {
	const runs: TextRun[] = [];
	const range = document.createRange();

	const walk = (node: Node, style: CSSStyleDeclaration): void => {
		if (node.nodeType === Node.TEXT_NODE) {
			const textNode = node as Text;
			const trimmed = textNode.data.trim();
			if (!trimmed) return;

			range.selectNodeContents(textNode);
			const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
			if (!rects.length) return;

			if (rects.length === 1) {
				runs.push({ text: trimmed, box: rectToBox(frame, rects[0]), style });
			} else {
				runs.push(...splitWrappedText(textNode, style, frame));
			}
			return;
		}

		if (node.nodeType === Node.ELEMENT_NODE) {
			const child = node as Element;
			if (isHiddenNode(child)) return;
			const childStyle = getComputedStyle(child);
			for (const grand of Array.from(child.childNodes)) walk(grand, childStyle);
		}
	};

	const rootStyle = getComputedStyle(root);
	for (const child of Array.from(root.childNodes)) walk(child, rootStyle);
	return runs;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Emits a `<text>` element (plus a stroked vector halo behind it when CSS `text-shadow` is active). */
const emitText = (
	text: string,
	x: number,
	y: number,
	anchor: "start" | "middle" | "end",
	style: CSSStyleDeclaration,
	frame: Frame,
	options: { suppressUnderline?: boolean; transform?: string } = {},
): string => {
	const ink = resolveColor(textColourOf(style));
	if (!ink) return "";

	const shared: Record<string, string | number | undefined> = {
		x,
		y,
		"text-anchor": anchor === "start" ? undefined : anchor,
		...fontAttrs(style, frame.cssScale, options.suppressUnderline ?? false),
		transform: options.transform,
	};

	const escaped = escapeXml(text);
	const halo = parseHalo(style, frame.cssScale);
	const parts: string[] = [];

	if (halo) {
		parts.push(
			tag(
				"text",
				{
					...shared,
					fill: "none",
					stroke: halo.hex,
					"stroke-opacity": halo.alpha < 1 ? halo.alpha : undefined,
					"stroke-width": halo.width,
					"stroke-linejoin": "round",
					"stroke-linecap": "round",
					"aria-hidden": "true",
				},
				escaped,
			),
		);
	}

	parts.push(
		tag(
			"text",
			{
				...shared,
				fill: ink.hex,
				"fill-opacity": ink.alpha < 1 ? ink.alpha : undefined,
			},
			escaped,
		),
	);

	return parts.join("");
};

const anchorForElement = (element: Element, style: CSSStyleDeclaration, singleRun: boolean, centeredLayer: boolean): "start" | "middle" | "end" => {
	if (!singleRun) return "start";
	const align = style.textAlign;
	if (align === "right" || align === "end") return "end";
	if (align === "center") return "middle";
	if (!centeredLayer) return "start";
	if (element.classList.contains("tablechart-end-name")) return "start";
	return align === "left" || align === "start" ? (element.getAttribute("style")?.includes("--_wrap") ? "start" : "middle") : "middle";
};

/** Serializes an HTML text container (caption, legend label, or `.tablechart-values` child) into pure vector SVG. */
export const serializeTextElement = (
	element: Element,
	frame: Frame,
	options: { suppressUnderline?: boolean; centeredLayer?: boolean; includeBox?: boolean; ignoreOpacity?: boolean } = {},
): string => {
	const style = getComputedStyle(element);
	if (element.hasAttribute("data-hidden") || element.classList.contains("tablechart-probe")) return "";
	if (style.display === "none" || style.visibility === "hidden") return "";

	const opacity = Number.parseFloat(style.opacity);
	if (!(opacity > 0)) return "";

	const parts: string[] = [];
	if (options.includeBox) {
		const boxRect = serializeBoxRect(element, style, frame);
		if (boxRect) parts.push(boxRect);
	}

	const angle = rotationOf(style);
	if (angle !== 0) {
		const text = element.textContent?.trim();
		if (text) {
			const box = rectToBox(frame, element.getBoundingClientRect());
			const centerX = (box.left + box.right) / 2;
			const centerY = (box.top + box.bottom) / 2;
			const metrics = fontMetrics(style);
			const baselineShift = ((metrics.fontAscent - metrics.fontDescent) / 2) * frame.cssScale;
			parts.push(
				emitText(text, centerX, centerY + baselineShift, "middle", style, frame, {
					suppressUnderline: options.suppressUnderline,
					transform: `rotate(${round(angle)} ${round(centerX)} ${round(centerY)})`,
				}),
			);
		}
	} else {
		const runs = extractRuns(element, frame);
		// Group runs sharing the same visual line to decide whether each line can use a clean anchor.
		const lineCounts = new Map<number, number>();
		for (const run of runs) {
			const bucket = Math.round(run.box.top / 4);
			lineCounts.set(bucket, (lineCounts.get(bucket) ?? 0) + 1);
		}

		for (const run of runs) {
			const bucket = Math.round(run.box.top / 4);
			const singleRun = (lineCounts.get(bucket) ?? 0) === 1;
			const anchor = anchorForElement(element, run.style, singleRun, options.centeredLayer ?? false);
			const x = anchor === "middle" ? (run.box.left + run.box.right) / 2 : anchor === "end" ? run.box.right : run.box.left;
			const metrics = fontMetrics(run.style);
			const boxTotal = metrics.fontAscent + metrics.fontDescent;
			const ratio = boxTotal > 0 ? metrics.fontAscent / boxTotal : 0.78;
			const y = run.box.top + (run.box.bottom - run.box.top) * ratio;
			parts.push(emitText(run.text, x, y, anchor, run.style, frame, { suppressUnderline: options.suppressUnderline }));
		}
	}

	let body = parts.filter(Boolean).join("");
	if (!body) return "";

	// Convert CSS `clip-path: inset(...)` on clipped bar/column values to an SVG `<clipPath>`.
	const clipPath = style.clipPath;
	if (clipPath && clipPath !== "none") {
		const box = rectToBox(frame, element.getBoundingClientRect());
		const clip = parseInsetClip(clipPath, box.left, box.top, box.right - box.left, box.bottom - box.top);
		if (clip) {
			const id = frame.nextId("clip");
			frame.defs.push(tag("clipPath", { id }, tag("rect", { x: clip.x, y: clip.y, width: clip.width, height: clip.height })));
			body = tag("g", { "clip-path": `url(#${id})` }, body);
		}
	}

	if (!options.ignoreOpacity && opacity < 1) body = tag("g", { opacity: round(opacity) }, body);
	return body;
};

/** Serializes all visible labels inside `.tablechart-values`. */
export const serializeValuesLayer = (layer: Element, frame: Frame): string =>
	Array.from(layer.children)
		.map((child) => serializeTextElement(child, frame, { centeredLayer: true, includeBox: true }))
		.filter(Boolean)
		.join("");
