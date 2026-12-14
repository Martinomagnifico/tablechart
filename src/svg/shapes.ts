import type { Frame } from "./config";
import { extractUrlId, parseInsetClip, resolveColor, round, roundNumbers, tag } from "./xml";

const DEF_TAGS = new Set(["pattern", "linearGradient", "radialGradient", "mask", "clipPath", "symbol"]);
const GEOMETRY_ATTRS: Record<string, string[]> = {
	rect: ["x", "y", "width", "height", "rx", "ry"],
	path: ["d"],
	circle: ["cx", "cy", "r"],
	ellipse: ["cx", "cy", "rx", "ry"],
	line: ["x1", "y1", "x2", "y2"],
	polygon: ["points"],
	polyline: ["points"],
	use: ["x", "y", "width", "height"],
};

const rewriteUrl = (value: string | null | undefined, idMap: Map<string, string>): string | undefined => {
	const oldId = extractUrlId(value);
	if (!oldId) return undefined;
	return `url(#${idMap.get(oldId) ?? oldId})`;
};

const isVisible = (element: Element, style: CSSStyleDeclaration): boolean => {
	if (element.hasAttribute("data-hidden")) return false;
	if (style.display === "none" || style.visibility === "hidden") return false;
	return Number.parseFloat(style.opacity) > 0;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Converts a CSS `clip-path: inset(...)` on an SVG shape into a `<clipPath><rect/></clipPath>` in `<defs>`. */
const clipForShape = (element: Element, style: CSSStyleDeclaration, idMap: Map<string, string>, frame: Frame): string | undefined => {
	const raw = style.clipPath;
	if (!raw || raw === "none") return undefined;

	const referenced = rewriteUrl(raw, idMap);
	if (referenced) return referenced;

	if (!(element instanceof SVGGraphicsElement)) return undefined;
	const box = element.getBBox();
	const rect = parseInsetClip(raw, box.x, box.y, box.width, box.height);
	if (!rect) return undefined;

	// Skip clips that cover the shape and its stroke without cutting anything.
	const margin = (Number.parseFloat(style.strokeWidth) || 0) / 2;
	if (rect.x <= box.x - margin && rect.y <= box.y - margin && rect.x + rect.width >= box.x + box.width + margin && rect.y + rect.height >= box.y + box.height + margin) {
		return undefined;
	}

	const id = frame.nextId("clip");
	frame.defs.push(tag("clipPath", { id }, tag("rect", { x: rect.x, y: rect.y, width: rect.width, height: rect.height })));
	return `url(#${id})`;
};

/** Resolves computed fill, stroke, opacity, mask and clip attributes of an SVG element into plain inline SVG attributes. */
const paintAttrs = (element: Element, style: CSSStyleDeclaration, idMap: Map<string, string>, frame: Frame): Record<string, string | number | undefined> => {
	const attrs: Record<string, string | number | undefined> = {};

	const fillUrl = rewriteUrl(style.fill, idMap);
	const fillOpacity = Number.parseFloat(style.fillOpacity);

	if (fillUrl) {
		attrs.fill = fillUrl;
		if (Number.isFinite(fillOpacity) && fillOpacity < 1) attrs["fill-opacity"] = round(fillOpacity);
	} else {
		const fill = resolveColor(style.fill);
		if (fill) {
			attrs.fill = fill.hex;
			const combined = round(fill.alpha * (Number.isFinite(fillOpacity) ? fillOpacity : 1));
			if (combined < 1) attrs["fill-opacity"] = combined;
		} else {
			attrs.fill = "none";
		}
	}

	if (style.fillRule === "evenodd") attrs["fill-rule"] = "evenodd";

	const strokeWidth = Number.parseFloat(style.strokeWidth);
	const strokeUrl = rewriteUrl(style.stroke, idMap);
	const strokeColor = strokeUrl ? null : resolveColor(style.stroke);

	if (strokeWidth > 0 && (strokeUrl || strokeColor)) {
		attrs.stroke = strokeUrl ?? strokeColor!.hex;
		const strokeOpacity = Number.parseFloat(style.strokeOpacity);
		const combined = round((strokeColor?.alpha ?? 1) * (Number.isFinite(strokeOpacity) ? strokeOpacity : 1));
		if (combined < 1) attrs["stroke-opacity"] = combined;
		attrs["stroke-width"] = round(strokeWidth);

		if (style.strokeDasharray && style.strokeDasharray !== "none") {
			attrs["stroke-dasharray"] = roundNumbers(style.strokeDasharray.replace(/px/g, ""));
		}
		const dashOffset = Number.parseFloat(style.strokeDashoffset);
		if (Number.isFinite(dashOffset) && dashOffset !== 0) attrs["stroke-dashoffset"] = round(dashOffset);
		if (style.strokeLinecap && style.strokeLinecap !== "butt") attrs["stroke-linecap"] = style.strokeLinecap;
		if (style.strokeLinejoin && style.strokeLinejoin !== "miter") attrs["stroke-linejoin"] = style.strokeLinejoin;
	}

	const opacity = Number.parseFloat(style.opacity);
	if (Number.isFinite(opacity) && opacity < 1) attrs.opacity = round(opacity);

	const mask = rewriteUrl(element.getAttribute("mask") ?? style.maskImage, idMap);
	if (mask) attrs.mask = mask;

	const clip = clipForShape(element, style, idMap, frame);
	if (clip) attrs["clip-path"] = clip;

	const transform = element.getAttribute("transform");
	if (transform) attrs.transform = roundNumbers(transform);

	return attrs;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Serializes a shape or group element, optionally keeping geometry only (for `<clipPath>`). */
const serializeElement = (element: Element, idMap: Map<string, string>, frame: Frame, geometryOnly = false): string => {
	const name = element.localName;
	if (name === "title" || name === "desc" || name === "defs" || DEF_TAGS.has(name)) return "";

	const style = getComputedStyle(element);
	if (!geometryOnly && !isVisible(element, style)) return "";

	if (name === "g") {
		const children = Array.from(element.children).map((child) => serializeElement(child, idMap, frame, geometryOnly)).filter(Boolean).join("");
		if (!children) return "";
		const attrs: Record<string, string | number | undefined> = {};
		const opacity = Number.parseFloat(style.opacity);
		if (Number.isFinite(opacity) && opacity < 1) attrs.opacity = round(opacity);
		const clip = clipForShape(element, style, idMap, frame);
		if (clip) attrs["clip-path"] = clip;
		const mask = rewriteUrl(element.getAttribute("mask") ?? style.maskImage, idMap);
		if (mask) attrs.mask = mask;
		const transform = element.getAttribute("transform");
		if (transform) attrs.transform = roundNumbers(transform);
		return tag("g", attrs, children);
	}

	const allowed = GEOMETRY_ATTRS[name];
	if (!allowed) return "";

	const attrs: Record<string, string | number | undefined> = {};
	for (const attr of allowed) {
		const value = element.getAttribute(attr);
		if (value !== null) attrs[attr] = roundNumbers(value);
	}

	if (name === "use") {
		const href = element.getAttribute("href") ?? element.getAttribute("xlink:href");
		if (href?.startsWith("#")) attrs.href = `#${idMap.get(href.slice(1)) ?? href.slice(1)}`;
	}

	if (!geometryOnly) {
		const paint = paintAttrs(element, style, idMap, frame);
		if (name !== "use" && paint.fill === "none" && !paint.stroke) return "";
		Object.assign(attrs, paint);
	}

	return tag(name, attrs);
};

// ---------------------------------------------------------------------------------------------------------------------------------

const copyAttrs = (element: Element, names: string[], idMap: Map<string, string>): Record<string, string | undefined> => {
	const attrs: Record<string, string | undefined> = {};
	const oldId = element.getAttribute("id");
	if (oldId) attrs.id = idMap.get(oldId) ?? oldId;

	for (const name of names) {
		const value = element.getAttribute(name);
		if (value !== null) attrs[name] = roundNumbers(value);
	}

	return attrs;
};

const serializeGradient = (element: Element, idMap: Map<string, string>): string => {
	const names = element.localName === "linearGradient"
		? ["x1", "y1", "x2", "y2", "gradientUnits", "gradientTransform", "spreadMethod"]
		: ["cx", "cy", "r", "fx", "fy", "gradientUnits", "gradientTransform", "spreadMethod"];
	const attrs = copyAttrs(element, names, idMap);

	const stops = Array.from(element.children)
		.filter((child) => child.localName === "stop")
		.map((stop) => {
			const style = getComputedStyle(stop);
			const color = resolveColor(style.stopColor);
			const stopOpacity = Number.parseFloat(style.stopOpacity);
			const opacity = round((color?.alpha ?? 1) * (Number.isFinite(stopOpacity) ? stopOpacity : 1));
			return tag("stop", {
				offset: stop.getAttribute("offset") ?? "0",
				"stop-color": color?.hex ?? "#000000",
				"stop-opacity": opacity < 1 ? opacity : undefined,
			});
		})
		.join("");

	return tag(element.localName, attrs, stops);
};

const serializeDef = (element: Element, idMap: Map<string, string>, frame: Frame): string => {
	const name = element.localName;

	if (name === "linearGradient" || name === "radialGradient") return serializeGradient(element, idMap);

	if (name === "pattern") {
		const attrs = copyAttrs(element, ["x", "y", "width", "height", "viewBox", "patternUnits", "patternContentUnits", "patternTransform"], idMap);
		const body = Array.from(element.children).map((child) => serializeElement(child, idMap, frame)).filter(Boolean).join("");
		return tag("pattern", attrs, body);
	}

	if (name === "mask") {
		const attrs = copyAttrs(element, ["x", "y", "width", "height", "maskUnits", "maskContentUnits"], idMap);
		const body = Array.from(element.children).map((child) => serializeElement(child, idMap, frame)).filter(Boolean).join("");
		return tag("mask", attrs, body);
	}

	if (name === "clipPath") {
		const attrs = copyAttrs(element, ["clipPathUnits"], idMap);
		const body = Array.from(element.children).map((child) => serializeElement(child, idMap, frame, true)).filter(Boolean).join("");
		return tag("clipPath", attrs, body);
	}

	if (name === "symbol") {
		const attrs = copyAttrs(element, ["viewBox", "x", "y", "width", "height"], idMap);
		const body = Array.from(element.children).map((child) => serializeElement(child, idMap, frame)).filter(Boolean).join("");
		return tag("symbol", attrs, body);
	}

	return "";
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Serializes the plot `<svg>` into defs (appended to `frame.defs`) and a vector markup string in plot coordinates. */
export const serializePlotSvg = (svg: SVGSVGElement, frame: Frame): string => {
	// Tablechart places `<pattern>` inside `<defs>` and `<mask>`/`<linearGradient>` directly inside `<svg>`.
	const defNodes: Element[] = [];
	for (const child of Array.from(svg.children)) {
		if (child.localName === "defs") defNodes.push(...Array.from(child.children));
		else if (DEF_TAGS.has(child.localName)) defNodes.push(child);
	}

	const idMap = new Map<string, string>();
	for (const node of defNodes) {
		const oldId = node.getAttribute("id");
		if (oldId) idMap.set(oldId, `${frame.prefix}-${oldId}`);
	}

	for (const node of defNodes) {
		const markup = serializeDef(node, idMap, frame);
		if (markup) frame.defs.push(markup);
	}

	const shapes = Array.from(svg.children).map((child) => serializeElement(child, idMap, frame)).filter(Boolean).join("");
	if (!shapes) return "";

	if (round(frame.offsetX) === 0 && round(frame.offsetY) === 0) return shapes;
	return tag("g", { transform: `translate(${round(frame.offsetX)} ${round(frame.offsetY)})` }, shapes);
};
