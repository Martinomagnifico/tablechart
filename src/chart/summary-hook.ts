// Hook for the separate `@martinomagnifico/tablechart/summary` import, mirroring `usePatterns` and `useSvg`.
export interface SummaryModule {
	init: (options?: Record<string, unknown>) => void;
	fill: (figure: HTMLElement, options?: Record<string, unknown>) => void;
}

let module: SummaryModule | null = null;
let moduleOptions: Record<string, unknown> | undefined;

/** Registers the summary module so `init()` starts it automatically. Pass optional summary settings as the second argument. */
export const useSummary = (summary: SummaryModule, options?: Record<string, unknown>): void => {
	module = summary;
	moduleOptions = options;
};

/** Starts the registered summary module before charts are made, if `Summary.init()` has not already run. */
export const startSummary = (): void => {
	module?.init(moduleOptions);
};
