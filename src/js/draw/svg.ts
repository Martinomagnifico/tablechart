const SVGNS = "http://www.w3.org/2000/svg";

/** Two decimals: a hundredth of a viewBox unit is far less than a pixel. */
export const short = (value: number): number => Math.round(value * 100) / 100;

export const svgEl = <K extends keyof SVGElementTagNameMap>(
	name: K,
	attrs: Record<string, string | number> = {}
): SVGElementTagNameMap[K] => {
	const node = document.createElementNS(SVGNS, name);

	for (const key in attrs) {
		const value = attrs[key];
		node.setAttribute(key, String(typeof value === "number" ? short(value) : value));
	}

	return node;
};

/** The outline of a hole `rect`, its rounded corners included, so a badge of 50% radius leaves an ellipse. */
export const outlineOf = (rect: SVGElement): string => {
	if (rect.tagName === "path") return rect.getAttribute("d") ?? "";

	// An open marker: a circle, or a polygon such as a diamond.
	if (rect.tagName === "circle") {
		const [cx, cy, radius] = ["cx", "cy", "r"].map((name) => Number(rect.getAttribute(name)) || 0);
		return `M${short(cx - radius)},${short(cy)}a${short(radius)},${short(radius)} 0 1 0 ${short(2 * radius)},0a${short(radius)},${short(radius)} 0 1 0 ${short(-2 * radius)},0z`;
	}

	if (rect.tagName === "polygon") return `M${(rect.getAttribute("points") ?? "").trim().split(/\s+/).join("L")}z`;
	const [x, y, rectWidth, rectHeight, rx0, ry0] = ["x", "y", "width", "height", "rx", "ry"].map((name) => Number(rect.getAttribute(name)) || 0);
	const rx = Math.min(rx0, rectWidth / 2);
	const ry = Math.min(ry0, rectHeight / 2);

	const arc = (dx: number, dy: number) => (rx && ry ? `a${short(rx)},${short(ry)} 0 0 1 ${short(dx)},${short(dy)}` : "");

	return `M${short(x + rx)},${short(y)}h${short(rectWidth - 2 * rx)}${arc(rx, ry)}v${short(rectHeight - 2 * ry)}${arc(-rx, ry)}h${short(2 * rx - rectWidth)}${arc(-rx, -ry)}v${short(2 * ry - rectHeight)}${arc(rx, -ry)}z`;
};
