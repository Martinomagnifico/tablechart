// Hook for the separate `@martinomagnifico/tablechart/svg` import, mirroring `usePatterns`.
export interface SvgExporter {
	toSvg: (target: Element, options?: Record<string, unknown>) => string;
	downloadSvg: (target: Element, filename?: string, options?: Record<string, unknown>) => void;
}

let exporter: SvgExporter | null = null;
const listeners = new Set<() => void>();

/** Registers the SVG exporter so chart menus include SVG download actions. */
export const useSvg = (svg: SvgExporter): void => {
	exporter = svg;
	for (const listener of listeners) listener();
};

/** Returns the registered SVG exporter, or `null` when `@martinomagnifico/tablechart/svg` has not been added. */
export const svgExporter = (): SvgExporter | null => exporter;

/** Notifies a menu when `useSvg()` is called after `init()`. */
export const onSvgReady = (callback: () => void): (() => void) => {
	listeners.add(callback);
	return () => listeners.delete(callback);
};
