export interface ColorValue {
	hex: string;
	alpha: number;
}

export interface FontMetrics {
	fontAscent: number;
	fontDescent: number;
}

// ---------------------------------------------------------------------------------------------------------------------------------

/** Two decimals keep sub-pixel positions, strokes and opacities accurate without bloating the XML. */
export const round = (value: number): number => Math.round(value * 100) / 100;

/** Rounds decimal numbers inside an SVG attribute string (such as `d`, `points`, `viewBox` or `transform`) to two decimals. */
export const roundNumbers = (text: string): string =>
	text.replace(/\d+\.\d+|\.\d+/g, (match) => String(round(Number(match)))).replace(/(^|[\s,([a-zA-Z])-0(?![.\d])/g, "$10");

export const escapeXml = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const formatAttrs = (values: Record<string, string | number | undefined | null>): string => {
	const parts: string[] = [];

	for (const [name, value] of Object.entries(values)) {
		if (value === undefined || value === null || value === "") continue;
		const text = typeof value === "number" ? String(round(value)) : value;
		parts.push(`${name}="${escapeXml(text)}"`);
	}

	return parts.length ? ` ${parts.join(" ")}` : "";
};

export const tag = (name: string, values: Record<string, string | number | undefined | null>, body?: string): string => {
	const attrs = formatAttrs(values);
	return body === undefined ? `<${name}${attrs}/>` : `<${name}${attrs}>${body}</${name}>`;
};

// ---------------------------------------------------------------------------------------------------------------------------------

let colorContext: CanvasRenderingContext2D | null = null;
const colorCache = new Map<string, ColorValue | null>();

const getContext = (): CanvasRenderingContext2D | null => {
	if (colorContext) return colorContext;
	const canvas = document.createElement("canvas");
	canvas.width = 1;
	canvas.height = 1;
	colorContext = canvas.getContext("2d", { willReadFrequently: true });
	return colorContext;
};

const toHex = (channel: number): string => channel.toString(16).padStart(2, "0");

const RGB_PATTERN = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i;

/** Converts any computed CSS colour (including oklch, color-mix, light-dark) to `#rrggbb` plus alpha. */
export const resolveColor = (cssValue: string | null | undefined): ColorValue | null => {
	if (!cssValue) return null;
	const trimmed = cssValue.trim();
	if (!trimmed || trimmed === "none" || trimmed === "transparent") return null;

	const cached = colorCache.get(trimmed);
	if (cached !== undefined) return cached;

	const rgb = RGB_PATTERN.exec(trimmed);
	if (rgb) {
		const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] ? 100 : 1);
		const clamped = Math.max(0, Math.min(1, alpha));
		const result = clamped <= 0 ? null : { hex: `#${toHex(Math.round(Number(rgb[1])))}${toHex(Math.round(Number(rgb[2])))}${toHex(Math.round(Number(rgb[3])))}`, alpha: round(clamped) };
		colorCache.set(trimmed, result);
		return result;
	}

	const context = getContext();
	if (!context) return null;

	context.clearRect(0, 0, 1, 1);
	// Sentinel fill detects invalid colour strings that the canvas silently ignores.
	context.fillStyle = "rgba(0, 0, 0, 0)";
	context.fillStyle = trimmed;
	context.fillRect(0, 0, 1, 1);

	const [red, green, blue, alphaByte] = context.getImageData(0, 0, 1, 1).data;
	const result = alphaByte === 0 ? null : { hex: `#${toHex(red)}${toHex(green)}${toHex(blue)}`, alpha: round(alphaByte / 255) };
	colorCache.set(trimmed, result);
	return result;
};

/** Resolves a CSS colour expression (such as `var(--_backdrop)` or `Canvas`) against a live element's context. */
export const resolveElementColor = (host: Element, cssExpression: string): ColorValue | null => {
	const probe = document.createElement("span");
	// Not `position: absolute`: in a grid, Safari then gives the figure the width of the whole grid.
	probe.style.cssText = `display:none;color:${cssExpression}`;
	host.append(probe);
	const computed = getComputedStyle(probe).color;
	probe.remove();
	return resolveColor(computed);
};

// ---------------------------------------------------------------------------------------------------------------------------------

const metricsCache = new Map<string, FontMetrics>();

/** Measures font-box ascent and descent so SVG `<text>` aligns with CSS inline boxes without `dominant-baseline`. */
export const fontMetrics = (style: CSSStyleDeclaration): FontMetrics => {
	const size = Number.parseFloat(style.fontSize) || 16;
	const font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
	const cached = metricsCache.get(font);
	if (cached) return cached;

	const context = getContext();
	let metrics: FontMetrics = { fontAscent: size * 0.78, fontDescent: size * 0.22 };

	if (context) {
		context.font = font;
		const measured = context.measureText("Hg");
		if (measured.fontBoundingBoxAscent > 0 && measured.fontBoundingBoxDescent >= 0) {
			metrics = { fontAscent: measured.fontBoundingBoxAscent, fontDescent: measured.fontBoundingBoxDescent };
		} else if (measured.actualBoundingBoxAscent > 0) {
			metrics = { fontAscent: measured.actualBoundingBoxAscent, fontDescent: measured.actualBoundingBoxDescent };
		}
	}

	metricsCache.set(font, metrics);
	return metrics;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Extracts `url(#id)` reference from a CSS or SVG attribute value. */
export const extractUrlId = (value: string | null | undefined): string | null => {
	if (!value) return null;
	const match = /url\(\s*["']?#([^"')]+)["']?\s*\)/.exec(value);
	return match ? match[1] : null;
};

/** Splits a CSS list on top-level commas outside parentheses. */
export const splitTopLevel = (value: string): string[] => {
	const parts: string[] = [];
	let depth = 0;
	let start = 0;

	for (let index = 0; index < value.length; index++) {
		const char = value[index];
		if (char === "(") depth++;
		else if (char === ")") depth = Math.max(0, depth - 1);
		else if (char === "," && depth === 0) {
			parts.push(value.slice(start, index).trim());
			start = index + 1;
		}
	}

	const tail = value.slice(start).trim();
	if (tail) parts.push(tail);
	return parts;
};

/** Parses a CSS `inset(...)` clip-path against a reference box, including nested `calc(...)` terms. */
export const parseInsetClip = (clipPath: string, left: number, top: number, width: number, height: number): { x: number; y: number; width: number; height: number } | null => {
	const trimmed = clipPath.trim();
	if (!trimmed.startsWith("inset(")) return null;

	let depth = 0;
	let end = -1;
	for (let index = 5; index < trimmed.length; index++) {
		if (trimmed[index] === "(") depth++;
		else if (trimmed[index] === ")") {
			depth--;
			if (depth === 0) {
				end = index;
				break;
			}
		}
	}
	if (end < 0) return null;

	const raw = trimmed.slice(6, end).split(/\s+round\s+/)[0].trim();
	const tokens = raw.match(/calc\([^)]+\)|[^\s]+/g);
	if (!tokens?.length) return null;

	const resolveToken = (token: string, basis: number): number => {
		const calc = /^calc\((.+)\)$/.exec(token);
		if (calc) {
			let sum = 0;
			const terms = calc[1].match(/[+-]?\s*[\d.]+(?:px|%)?/g) ?? [];
			for (const term of terms) sum += resolveToken(term.replace(/\s+/g, ""), basis);
			return sum;
		}
		if (token.endsWith("%")) return (Number.parseFloat(token) / 100) * basis;
		return Number.parseFloat(token) || 0;
	};

	const [first, second = first, third = first, fourth = second] = tokens;
	const insetTop = resolveToken(first, height);
	const insetRight = resolveToken(second, width);
	const insetBottom = resolveToken(third, height);
	const insetLeft = resolveToken(fourth, width);

	return {
		x: left + insetLeft,
		y: top + insetTop,
		width: Math.max(0, width - insetLeft - insetRight),
		height: Math.max(0, height - insetTop - insetBottom),
	};
};
