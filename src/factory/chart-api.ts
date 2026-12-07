// The API of a chart on its figure (`figure.tablechart`) and of `init`.

export interface TablechartChart {
	figure: HTMLElement;

	/** Lays the chart out again, for example after a script has changed its text. */
	refresh(): void;

	/** Stops watching scroll, size and language. The chart stays as it is. */
	destroy(): void;

	/** On a chart that steps (`data-fragment`): shows one step more. */
	next(): void;

	/** On a chart that steps: shows one step less. */
	previous(): void;

	/** On a chart that steps: shows the chart up to `step`, from 0 to `steps`. */
	stepTo(step: number): void;

	/** Builds the chart again, with its animation. A chart with steps goes back to its first step. */
	replay(): void;

	/** Takes the chart back to its start, to build when it scrolls into view. */
	reset(): void;

	/** How many steps are shown. */
	readonly step: number;

	/** How many steps the chart has; 0 for a chart that does not step. */
	readonly steps: number;
}

export interface TablechartInstance {
	charts: TablechartChart[];

	/** Renders every chart again, for example after a script has changed its text. */
	refresh(): void;

	/** Stops watching scroll, size and language. The charts stay as they are. */
	destroy(): void;
}

declare global {
	interface HTMLElement {
		tablechart?: TablechartChart;
	}
}
