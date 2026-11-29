// With two horizontal reference lines or more, the chart keeps room at one side, and their labels go there, clear of the values.
import { AXIS_GAP, VIEWBOX_WIDTH } from "../config";
import { short, svgEl } from "../draw/svg";
import { sizeOf } from "../layout/measure";
import type { ChartState } from "../types";
import { continueDash, elbowAcross, joinedLines, leaveAt, REFERENCE_CONNECTOR_CLASS } from "./connectors";
import { spreadGroups } from "./spread";
import { shownText } from "./badge";

// Beside the plot, or in a key under the chart where they would not fit beside it on one line.
export type Side = { side: "left" | "right"; gap: number };
export type Beside = Side | { side: "key"; gap: 0 };

// Over the numbers of a value axis, as the values of the crosshair: as far from the plot as the numbers.
const OVER_AXIS_GAP = AXIS_GAP;

// The space between the plot and the labels, in pixels; the connectors bend halfway.
const GAP = 12;

// The most a side may take of the figure, else the labels stay on their lines.
const MOST = 0.25;

// A label wider than this share of the figure goes in the key instead.
const WIDEST = 0.2;

// The space between labels in a row, in pixels, as `spreadAbove` keeps it.
const ROW_GAP = 6;

// ---------------------------------------------------------------------------------------------------------------------------------

/** The labels of horizontal reference lines: lines at a value, on a chart with categories under it. */
const acrossLabels = (state: ChartState): HTMLElement[] => {
	if (state.type.categories === "beside" || state.type.axes || state.type.centre) return [];

	return state.annotations.flatMap(({ spec, badge }) =>
		badge instanceof HTMLElement && spec.getAttribute("data-annotation") === "reference" && !spec.hasAttribute("data-name") ? [badge] : []
	);
};

// The texts of the labels when the room was measured, per figure.
const measuredTexts = new WeakMap<HTMLElement, string>();

const textsOf = (labels: HTMLElement[]): string => labels.map(shownText).join("\n");

/** All labels of reference lines, whose widths decide between beside the plot, a row and the key. */
const referenceLabels = (state: ChartState): HTMLElement[] =>
	state.annotations.flatMap(({ spec, badge }) => (badge instanceof HTMLElement && spec.getAttribute("data-annotation") === "reference" ? [badge] : []));

/** Notes the texts of the labels as they are measured, at the start of a render. */
export const rememberTexts = (state: ChartState): void => {
	measuredTexts.set(state.figure, textsOf(referenceLabels(state)));
};

/** Whether the labels got other texts in this render, such as `{value}` filled in, so the room needs to be measured again. */
export const besideChanged = (state: ChartState): boolean => {
	const labels = referenceLabels(state);
	return labels.length > 1 && measuredTexts.get(state.figure) !== textsOf(labels);
};

/**
 * Before the width is read: the room at the side for the labels, as a margin of the plot and of the names under it.
 * With a value axis, the labels go over its numbers, like the values of the crosshair; without one, on the right.
 * With two value axes there is no side, and the labels stay on the lines.
 */
export const makeRoomBeside = (state: ChartState, axis: "left" | "right" | null): Beside | null => {
	const labels = acrossLabels(state);
	const namesUnder = state.categories[0]?.parentElement ?? null;
	const side = axis ?? "right";
	const margin = side === "left" ? "marginLeft" : "marginRight";

	for (const label of labels) {
		label.removeAttribute("data-side");
		label.removeAttribute("data-over-axis");
		label.removeAttribute("data-key");
	}

	if (labels.length < 2 || state.rightAxis) return null;

	// The text from the last render, or as written, with `{value}` wider than its value; `besideChanged` then asks for one more render.
	const figureWidth = state.figure.clientWidth;
	const widest = Math.max(...labels.map((label) => label.offsetWidth + 1));
	const gap = axis ? OVER_AXIS_GAP : GAP;
	const room = widest + gap;

	// Too wide to go beside the plot on one line: in the key under the chart.
	if (widest > figureWidth * WIDEST || room > figureWidth * MOST) {
		for (const label of labels) label.setAttribute("data-key", "");
		return { side: "key", gap: 0 };
	}

	for (const label of labels) {
		label.setAttribute("data-side", side);
		label.toggleAttribute("data-over-axis", !!axis);
	}

	// Over the axis, the numbers already have room: the margin only grows for a label that is wider.
	const already = Number.parseFloat(state.plot.style[margin]) || 0;
	state.plot.style[margin] = `${axis ? Math.max(already, room) : already + room}px`;
	if (namesUnder) namesUnder.style[margin] = state.plot.style[margin];

	return { side, gap };
};

/** Where a label goes beside the plot, centred on its line; `spreadBeside` then moves labels that touch apart. */
export const placeBeside = (badge: HTMLElement, beside: Side, lineEnd: number, at: number, unit: number, height: number, lineLength: number): void => {
	const width = sizeOf(badge).width * unit;
	const x = beside.side === "right" ? VIEWBOX_WIDTH + beside.gap * unit + width / 2 : -beside.gap * unit - width / 2;

	badge.dataset.lineEnd = String(lineEnd);
	badge.dataset.lineLength = String(lineLength);
	badge.dataset.lineAt = String(at);
	badge.style.left = `${(x / VIEWBOX_WIDTH) * 100}%`;
	badge.style.top = `${(at / height) * 100}%`;
};

// Text and lines keep this far from an axis, in pixels.
const CLEAR = 2;

/** Labels on one side that would touch move apart up and down, centred on their lines, between the top and 2px above the baseline. */
export const spreadBeside = (badges: HTMLElement[], unit: number, base: number, full: number): void => {
	const items = badges
		.map((badge) => ({ badge, size: sizeOf(badge).height * unit, at: Number(badge.dataset.lineAt) }))
		.sort((first, second) => first.at - second.at);

	const middles = spreadGroups(items, 4 * unit, 0, base - CLEAR * unit);
	for (const [index, { badge }] of items.entries()) badge.style.top = `${(middles[index] / full) * 100}%`;
};

/** From the end of each line to its label: straight on at the same height, or across, up or down, and across to the label. */
export const connectBeside = (svg: SVGSVGElement, badges: HTMLElement[], beside: Side, unit: number, height: number): void => {
	const edge = beside.side === "right" ? VIEWBOX_WIDTH + beside.gap * unit : -beside.gap * unit;
	const bend = beside.side === "right" ? VIEWBOX_WIDTH + (beside.gap * unit) / 2 : (-beside.gap * unit) / 2;

	for (const badge of badges) {
		const lineEnd = Number(badge.dataset.lineEnd);
		const at = Number(badge.dataset.lineAt);
		const y = leaveAt(at, (Number.parseFloat(badge.style.top) / 100) * height, sizeOf(badge).height * unit, unit);
		// On the right, on from the end of the line; on the left, from the label to the start of the line, so the dashes meet there.
		const right = beside.side === "right";
		const path = svgEl("path", {
			class: REFERENCE_CONNECTOR_CLASS,
			d: right ? elbowAcross(lineEnd, at, bend, y, edge, unit) : elbowAcross(edge, y, bend, at, lineEnd, unit),
			"data-note": badge.dataset.note ?? "",
			"data-kind": beside.side,
			"data-bend": bend,
			"data-edge": edge,
			...(badge.dataset.line === "dotted" && { "data-line": "dotted" }),
			style: `--after:${badge.style.getPropertyValue("--after") || 0}`,
		});

		svg.appendChild(path);
		continueDash(path, unit, right ? "start" : "end", Number(badge.dataset.lineLength) / unit);
	}

	// A line that joins another has no label of its own, but a straight piece to the side, so it keeps its length when it moves.
	for (const line of joinedLines(svg, "horizontal")) {
		const box = line.getBBox();
		const right = beside.side === "right";
		const path = svgEl("path", {
			class: REFERENCE_CONNECTOR_CLASS,
			d: right ? `M${short(box.x + box.width)},${short(box.y)}H${short(edge)}` : `M${short(edge)},${short(box.y)}H${short(box.x)}`,
			"data-note": line.dataset.note ?? "",
			"data-kind": beside.side,
			"data-joined": "",
			"data-bend": bend,
			"data-edge": edge,
			...(line.dataset.line === "dotted" && { "data-line": "dotted" }),
		});

		svg.appendChild(path);
		continueDash(path, unit, right ? "start" : "end", box.width / unit);
	}
};

/**
 * Whether the labels of vertical lines in one row go in the key: two or more that together, with the space between them, are wider
 * than the chart. Labels from the last render, or as written, with `{value}`; `besideChanged` then asks for one more render.
 */
export const keyForRow = (labels: HTMLElement[], width: number): boolean => {
	for (const label of labels) label.removeAttribute("data-key");
	if (labels.length < 2) return false;

	const together = labels.reduce((sum, label) => sum + label.offsetWidth, 0) + (labels.length - 1) * ROW_GAP;
	const inKey = together > width;
	for (const label of labels) label.toggleAttribute("data-key", inKey);
	return inKey;
};

// ---------------------------------------------------------------------------------------------------------------------------------

const KEY_CLASS = "tablechart-reference-key";

/** The key under the chart: per reference line a short piece of it in its look, and its label. Gone again if there is none. */
export const renderKey = (state: ChartState, badges: HTMLElement[]): void => {
	state.figure.querySelector(`:scope > .${KEY_CLASS}`)?.remove();
	if (!badges.length) return;

	const key = document.createElement("div");
	key.className = KEY_CLASS;
	key.setAttribute("aria-hidden", "true");

	for (const badge of badges) {
		const item = document.createElement("span");
		const sample = svgEl("svg", { viewBox: "0 0 24 8", width: 24, height: 8 });
		sample.appendChild(svgEl("line", { class: REFERENCE_CONNECTOR_CLASS, x1: 0, x2: 24, y1: 4, y2: 4, ...(badge.dataset.line === "dotted" && { "data-line": "dotted" }) }));
		const text = document.createElement("span");
		text.textContent = shownText(badge);
		item.append(sample, text);
		key.append(item);
	}

	// Under the names if they are under the chart, else under the chart; before a legend under the chart.
	const names = state.categories[0]?.parentElement;
	(names?.parentElement === state.figure ? names : state.plot).after(key);
};
