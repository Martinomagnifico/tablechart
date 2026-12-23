// One tooltip for the page, and one set of document listeners, whatever the number of charts; as in the published library.
import type { Config } from "../config";
import { place } from "../layout/place";
import { cssVar } from "../shared/settings";

const TIP_CLASS = "tablechart-tooltip";

// A child of body does not inherit the chart's variables, so these are copied from the chart when it opens.
const COPIED = [
	"--tablechart-surface",
	"--_surface",
	"--_backdrop",
	"--tablechart-tooltip-surface",
	"--tablechart-tooltip-color",
	"--tablechart-tooltip-border",
	"--tablechart-tooltip-radius",
	"--tablechart-tooltip-padding",
	"--tablechart-tooltip-shadow",
	"--tablechart-series-cap",
	"--tablechart-bar-border-width",
];

/** The chart a tooltip is for. */
export interface TipOwner {
	figure: HTMLElement;
	plot: HTMLElement;
}

let tip: HTMLElement | null = null;
let content: HTMLElement;
let arrow: HTMLElement;
let owner: TipOwner | null = null;
let shownRow: number | null = null;
let shownSeries: number | undefined;
let timer = 0;

// While the tooltip fades out after a scroll, it follows its chart.
const LEAVE_TIME = 300;
let leaving = 0;
let origin = { left: 0, top: 0, scale: 1 };

// ---------------------------------------------------------------------------------------------------------------------------------

export const hideTip = (): void => {
	clearTimeout(timer);
	cancelAnimationFrame(leaving);
	leaving = 0;
	if (!tip || !owner) return;
	tip.hidden = true;
	tip.removeAttribute("data-leaving");
	tip.style.removeProperty("translate");
	owner = null;
	shownRow = null;
	shownSeries = undefined;
};

/** Fades the tooltip out, and keeps it next to its row while the page moves. */
export const leaveTip = (): void => {
	if (!tip || !owner || leaving) return;
	if (matchMedia("(prefers-reduced-motion: reduce)").matches) return hideTip();

	const node = tip;
	const plot = owner.plot;
	const start = performance.now();
	node.setAttribute("data-leaving", "");

	const follow = (now: number) => {
		const rect = plot.getBoundingClientRect();
		node.style.translate = `${(rect.left - origin.left) / origin.scale}px ${(rect.top - origin.top) / origin.scale}px`;

		if (now - start < LEAVE_TIME) leaving = requestAnimationFrame(follow);
		else hideTip();
	};

	leaving = requestAnimationFrame(follow);
};

/** A short wait, so the pointer can move from the chart onto the tooltip. */
export const hideTipSoon = (): void => {
	clearTimeout(timer);
	timer = window.setTimeout(hideTip, 120);
};

export const tipOwner = (): TipOwner | null => owner;

export const tipRow = (): number | null => shownRow;

// ---------------------------------------------------------------------------------------------------------------------------------

// The scale an element has on screen, such as in the slides of a presentation; from `getComputedStyle()`, as `offsetWidth` is rounded.
export const scaleOf = (element: HTMLElement, onScreen: number): number => onScreen / Number.parseFloat(getComputedStyle(element).width) || 1;

// The `tooltipparent` option: an element, a selector, or else the body.
const parentOf = (config: Config): HTMLElement => {
	const asked = config.tooltipparent;
	const found = typeof asked === "string" ? document.querySelector<HTMLElement>(asked) : asked;
	return found ?? document.body;
};

const make = (): HTMLElement => {
	const node = document.createElement("div");
	node.className = TIP_CLASS;

	// The table is what screen readers read; this only repeats it.
	node.setAttribute("aria-hidden", "true");
	node.hidden = true;
	content = document.createElement("div");
	arrow = document.createElement("div");
	arrow.className = `${TIP_CLASS}-arrow`;
	node.append(content, arrow);
	document.body.append(node);
	node.addEventListener("pointerenter", () => clearTimeout(timer));
	node.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && hideTipSoon());

	document.addEventListener("pointerdown", (event) => {
		const target = event.target as Node;
		if (owner && !owner.plot.contains(target) && !node.contains(target)) leaveTip();
	});

	window.addEventListener("resize", hideTip);
	return node;
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Opens the tooltip for `row` of a chart with `nodes`, beside `anchor`, a box on the screen. */
export const showTip = (chart: TipOwner, row: number, nodes: Node[], anchor: DOMRect, config: Config, series?: number): void => {
	clearTimeout(timer);
	if (owner?.figure === chart.figure && shownRow === row && shownSeries === series && !leaving) return;
	if (leaving || (owner && owner.figure !== chart.figure)) hideTip();
	tip ??= make();
	content.replaceChildren(...nodes);
	tip.toggleAttribute("data-clickable", !!content.querySelector("a[href], button, input, select, textarea, summary, [tabindex]"));

	const style = getComputedStyle(chart.figure);

	for (const name of COPIED) {
		const value = cssVar(style, name);
		if (value) tip.style.setProperty(name, value);
		else tip.style.removeProperty(name);
	}

	tip.style.setProperty("--_color", style.color);
	tip.style.colorScheme = style.colorScheme;
	tip.style.fontFamily = style.fontFamily;

	const parent = parentOf(config);
	if (tip.parentElement !== parent) parent.append(tip);
	owner = chart;
	shownRow = row;
	shownSeries = series;
	tip.hidden = false;

	// At the top left of its parent, where it is measured: so it does not wrap where it was last time, and to read its parent's scale.
	tip.style.left = "0px";
	tip.style.top = "0px";
	const at = tip.getBoundingClientRect();
	const frame = { x: at.left, y: at.top, scale: scaleOf(tip, at.width) };

	// The size the text of the chart has on screen; a chart can be scaled, and so can the parent of the tooltip.
	const plotBox = chart.plot.getBoundingClientRect();
	tip.style.fontSize = `${(Number.parseFloat(style.fontSize) * scaleOf(chart.plot, plotBox.width)) / frame.scale}px`;
	place(tip, arrow, anchor, frame);
	origin = { left: plotBox.left, top: plotBox.top, scale: frame.scale };
};

/** Closes the tooltip if it belongs to `figure`, such as when the chart is destroyed. */
export const releaseTip = (figure: HTMLElement): void => {
	if (owner?.figure === figure) hideTip();
};

// ---------------------------------------------------------------------------------------------------------------------------------

// Only a mouse that moves opens a tooltip. A key or a scroll closes it, and a page that changes under a resting pointer, such as
// the next slide, does not open one: browsers send a pointer event then, but at the same place on the screen.
let resting = false;
let moved = true;
let lastX = Number.NaN;
let lastY = Number.NaN;
let watching = false;

/** Whether a key or a scroll changed the page under the pointer since it last moved. */
export const pointerRests = (): boolean => resting;

/** Whether the last mouse event was at the same place on the screen, so it is not a move of the person. */
export const mouseStill = (): boolean => !moved;

export const pointerMoves = (): void => {
	resting = false;
};

export const watchPointer = (): void => {
	if (watching) return;
	watching = true;

	document.addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType !== "mouse") return;
			moved = event.screenX !== lastX || event.screenY !== lastY;
			lastX = event.screenX;
			lastY = event.screenY;
			if (moved) resting = false;
		},
		{ capture: true, passive: true }
	);

	// A key, or a scroll: the page changes under the pointer. After a scroll, the tooltip fades out next to its row.
	const rest = (event: Event) => {
		resting = true;

		// A key on a chart that shows its rows by keyboard is for that chart.
		if (event.type === "scroll") leaveTip();
		else if (!(event.target as Element).closest?.(".tablechart-plot[tabindex]")) hideTip();
	};

	document.addEventListener("keydown", rest, true);
	window.addEventListener("scroll", rest, { capture: true, passive: true });
};
