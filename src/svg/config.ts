/** Options for exporting a chart as a standalone SVG. */
export interface SvgOptions {
	/** Include `<figcaption>` in the SVG. Defaults to `true`. */
	title?: boolean;

	/** Include `.tablechart-legend` in the SVG. Defaults to `true`. */
	legend?: boolean;

	/** Background behind the chart: `true` uses the chart backdrop, `false` is transparent, or a CSS colour string. Defaults to `true`. */
	background?: boolean | string;

	/** Omit `<title>` from the SVG when the host document provides its own description. Defaults to `false`. */
	decorative?: boolean;

	/** Extra room in pixels around the exported chart. Defaults to `0`. */
	padding?: number;

	/** Prefix for `<defs>` IDs so multiple SVGs on one page never collide. Defaults to a unique prefix per call. */
	prefix?: string;
}

export interface ResolvedOptions {
	title: boolean;
	legend: boolean;
	background: boolean | string;
	decorative: boolean;
	padding: number;
	prefix: string;
}

export interface Box {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** Coordinate transform and shared `<defs>` collector for one export. */
export interface Frame {
	plotLeft: number;
	plotTop: number;
	scaleX: number;
	scaleY: number;
	cssScale: number;
	offsetX: number;
	offsetY: number;
	width: number;
	height: number;
	prefix: string;
	defs: string[];
	nextId: (kind: string) => string;
}

// ---------------------------------------------------------------------------------------------------------------------------------

let exportCount = 0;

/** Fills in default export options and assigns a unique ID prefix when omitted. */
export const resolveOptions = (options: SvgOptions = {}): ResolvedOptions => ({
	title: options.title ?? true,
	legend: options.legend ?? true,
	background: options.background ?? true,
	decorative: options.decorative ?? false,
	padding: options.padding ?? 0,
	prefix: options.prefix ?? `tc-svg-${++exportCount}`,
});

/** Converts a viewport X coordinate to exported SVG X coordinate. */
export const toSvgX = (frame: Frame, clientX: number): number => (clientX - frame.plotLeft) / frame.scaleX + frame.offsetX;

/** Converts a viewport Y coordinate to exported SVG Y coordinate. */
export const toSvgY = (frame: Frame, clientY: number): number => (clientY - frame.plotTop) / frame.scaleY + frame.offsetY;

/** Converts a viewport DOMRect to exported SVG coordinates. */
export const rectToBox = (frame: Frame, rect: DOMRect): Box => ({
	left: toSvgX(frame, rect.left),
	top: toSvgY(frame, rect.top),
	right: toSvgX(frame, rect.right),
	bottom: toSvgY(frame, rect.bottom),
});
