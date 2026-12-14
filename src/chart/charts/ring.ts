// A donut or pie: a slice per row from the top, clockwise, in the order of the table, and the total in the middle of a donut.
import type { Ask, Data } from "../data";
import { PLAIN_CSS } from "../css-settings";
import { written } from "../format";
import { plotHeightOf } from "../frame";
import { textHeight, textSize, textWidth } from "../measure";
import type { Arc, Scene, Text } from "../scene";
import { inkInline } from "./common";
import { inkCss } from "../render/draw";
import { over } from "../colour/core/rgb";
import { DIGITS, fitsIn, INSIDE_AT, NUMBER_FROM, reachFor, ringNumbers } from "./ring-numbers";
import { NAMES_LEAST } from "./names-wrap";

// The height of the plot as a share of its width, as in the published library.
const ASPECT = 0.66;

// The gap between slices is set for a ring this many pixels across the middle to the outside (a donut 500px wide).
const RING_REFERENCE = 250;

// Breathing room between the ring or its outside numbers and the edge of the plot, in pixels.
const RING_EDGE = 2;

const TURN = 2 * Math.PI;

// The room between the total and the ring, in pixels, and the least size of a total that shows.
const CENTRE_GAP = 3;
const CENTRE_LEAST = 0.5;

/**
 * How large the total is: smaller to fit in the hole, down to the least size of names. Smaller than that, it may cross the
 * ring with a halo, up to the middle of the ring; past that, it gets smaller still, and below half its size it is left out.
 */
const centreFit = (text: string, layer: Element, inner: number, outer: number): { fit: number; halo: boolean } => {
	// From the middle to a corner of the digits, which are about three quarters of the size high.
	const reach = Math.hypot(textWidth(text, layer, "tablechart-centre") / 2, (textSize(layer, "tablechart-centre") * 0.75) / 2);
	if (!reach) return { fit: 1, halo: false };

	const fits = (inner - CENTRE_GAP) / reach;
	if (fits >= NAMES_LEAST) return { fit: Math.min(fits, 1), halo: false };
	return { fit: Math.min(NAMES_LEAST, (inner + outer) / 2 / reach), halo: true };
};

/** The total in the middle: the value of the total row, or else the sum of the slices that are on. */
const centreOf = (data: Data, sizes: number[], x: number, y: number, ask: Ask, layer: Element, inner: number, outer: number): Text => {
	const total = data.slices?.total;
	const sum = sizes.reduce((all, size) => all + size, 0);
	const text = written(total?.value ?? sum, total?.format ?? data.formats[0]);
	const { fit, halo } = centreFit(text, layer, inner, outer);

	return {
		kind: "text",
		key: "total|0",
		class: "tablechart-centre",
		style: "",
		row: 0,
		opacity: ask.empty || fit < CENTRE_LEAST ? 0 : 1,
		x,
		y,
		text,
		fit: fit < 1 ? fit : undefined,
		halo: halo ? 1 : undefined,
	};
};

/** A slice with too little contrast, and no pattern, gets a border: the whole shape in the colour of the border, the slice inside it. */
const bordered = (slice: Arc, series: number, ask: Ask): Arc[] => {
	const ink = !ask.patterns?.[series] && ask.borders?.inks[series];
	const width = ask.borders?.width ?? 0;
	if (!ink || !width) return [slice];

	// The ink of a border goes over the colour of its slice, as on the side of a bar, not over the background.
	const fill = ask.borders?.fills[series];
	const colour = fill ? over(ink, fill) : ink;
	const border: Arc = { ...slice, key: `slice-border|${series}`, class: "tablechart-slice-border", style: `--_border: ${inkCss(colour)};`, source: undefined };
	const inside = { inner: slice.inner > 0 ? slice.inner + width : 0, outer: slice.outer - width, gap: slice.gap ? slice.gap + 2 * width : 0, corner: Math.max((slice.corner ?? 0) - width, 0) };
	return [border, { ...slice, ...inside }];
};

interface SliceLabel {
	start: number;
	span: number;
	sin: number;
	cos: number;
	wide: number;
	line: number;
}

const sliceLabels = (data: Data, sizes: number[], layer: Element): SliceLabel[] => {
	const plainLine = textHeight(layer, "tablechart-value");
	const whole = sizes.reduce((all, size) => all + size, 0);
	if (whole <= 0) return [];

	const labels: SliceLabel[] = [];
	let before = 0;

	for (const [series, size] of sizes.entries()) {
		if (size <= 0) continue;
		const start = (before / whole) * TURN;
		const span = (size / whole) * TURN;
		before += size;
		const middle = start + span / 2;
		const className = ["tablechart-value", ...(data.slices?.classes[series] ?? [])].join(" ");
		const text = written(data.values[series][0] ?? 0, data.formats[series]);
		labels.push({
			start,
			span,
			sin: Math.sin(middle),
			cos: Math.cos(middle),
			wide: textWidth(text, layer, className),
			line: className === "tablechart-value" ? plainLine : textHeight(layer, className),
		});
	}

	return labels;
};

const ringBounds = (
	labels: SliceLabel[],
	outer: number,
	fit: number,
	inside: boolean,
	gapFor: (outer: number) => number,
	reserveVertical: boolean
): { left: number; right: number; top: number; bottom: number } => {
	let [left, right, top, bottom] = [-outer, outer, -outer, outer];
	let tallest = 0;

	for (const label of labels) {
		const [wide, line] = [label.wide * fit, label.line * fit];
		if (inside) {
			const probe: Arc = { kind: "arc", key: "", class: "", style: "", row: 0, opacity: 1, cx: 0, cy: 0, inner: 0, outer, start: label.start, span: label.span, gap: gapFor(outer) };
			if (fitsIn(probe, label.sin * outer * INSIDE_AT, -label.cos * outer * INSIDE_AT, wide, line)) continue;
		}
		tallest = Math.max(tallest, line);
		const reach = reachFor(outer + NUMBER_FROM, label.sin, label.cos, wide / 2, (line * DIGITS) / 2);
		const [labelX, labelY] = [label.sin * reach, -label.cos * reach];
		const halfDigits = (line * DIGITS) / 2;
		left = Math.min(left, labelX - wide / 2);
		right = Math.max(right, labelX + wide / 2);
		top = Math.min(top, labelY - halfDigits);
		bottom = Math.max(bottom, labelY + halfDigits);
	}

	if (reserveVertical && tallest > 0) {
		const vertical = outer + NUMBER_FROM + tallest * DIGITS;
		top = Math.min(top, -vertical);
		bottom = Math.max(bottom, vertical);
	}

	return { left, right, top, bottom };
};

/**
 * The radius of the ring, sized to the actual room its outside numbers need at their angles around the centre. Where wide numbers
 * pinch the ring horizontally, they scale down first, to `NAMES_LEAST`.
 */
const ringRoom = (
	data: Data,
	sizes: number[],
	gapFor: (outer: number) => number,
	layer: Element,
	width: number,
	height: number,
	inside: boolean,
	reserveVertical: boolean
): { outer: number; fit: number } => {
	const labels = sliceLabels(data, sizes, layer);
	const maxOuter = Math.max(10, Math.min(width, height) / 2 - RING_EDGE);

	const roomAt = (fit: number, checkWidth: boolean): number => {
		const fitsAt = (outer: number): boolean => {
			const { left, right, top, bottom } = ringBounds(labels, outer, fit, inside, gapFor, reserveVertical);
			return Math.max(-top, bottom) <= height / 2 - RING_EDGE && (!checkWidth || Math.max(-left, right) <= width / 2 - RING_EDGE);
		};

		if (fitsAt(maxOuter)) return maxOuter;
		let [low, high] = [10, maxOuter];
		for (let step = 0; step < 16; step++) {
			const mid = (low + high) / 2;
			if (fitsAt(mid)) low = mid;
			else high = mid;
		}
		return low;
	};

	let fit = 1;
	while (fit > NAMES_LEAST && roomAt(fit, true) + 0.5 < roomAt(fit, false)) fit = Math.max(NAMES_LEAST, fit - 0.05);
	return { outer: roomAt(fit, true), fit };
};

export const ringScene = (data: Data, ask: Ask, layer: Element, pie: boolean): Scene => {
	const css = ask.css ?? PLAIN_CSS;
	const width = ask.width;
	// A most height comes first, as wide as it is high; without one, a share of the width.
	const [least, most] = css.heights;
	const [shared] = plotHeightOf(css, width, ASPECT);
	const height = css.fill === undefined && css.ownMost !== undefined ? Math.min(Math.max(Math.min(width, css.ownMost), least), most) : shared;

	// A slice that is off keeps its place with no length; one that waits for its step keeps its room, empty, as published.
	const waits = (series: number) => !!ask.waiting?.(series, 0);
	const allSizes = data.values.map((values) => Math.abs(values[0] ?? 0));
	const sizes = allSizes.map((size, series) => (ask.off.has(series) ? 0 : size));
	const whole = sizes.reduce((all, size) => all + size, 0);

	// One slice alone is a whole ring, without a gap.
	const showing = sizes.filter((size, series) => size > 0 && !waits(series)).length;
	const gapFor = (radius: number) => (showing > 1 ? (css.sliceGap * radius) / RING_REFERENCE : 0);
	const inside = pie && ask.labels !== "outside";

	// Sized to the whole chart so toggling slices keeps the ring steady, shrinking only if a remaining label needs more room.
	const base = ringRoom(data, allSizes, gapFor, layer, width, height, inside, !!ask.toggles);
	const active = ask.off.size ? ringRoom(data, sizes, gapFor, layer, width, height, inside, false) : base;
	const outer = Math.min(base.outer, active.outer);
	const fit = Math.min(base.fit, active.fit);
	const inner = pie ? 0 : outer * (1 - (ask.ringFill ?? 0.42));
	const [x, y] = [width / 2, height / 2];
	const gap = gapFor(outer);
	let before = 0;

	const slices = data.series.map((_one, series): Arc => {
		const room = whole ? sizes[series] / whole : 0;
		const share = waits(series) ? 0 : room;
		const start = before * TURN;
		before += room;
		const classes = data.slices?.classes[series] ?? [];

		return {
			kind: "arc",
			key: `slice|${series}`,
			class: ["tablechart-slice", ...classes].join(" "),
			style: inkInline(series),
			row: series,
			source: { series, row: 0 },
			opacity: 1,
			cx: x,
			cy: y,
			inner,
			outer,
			start,
			span: share * TURN,
			gap,
			corner: css.sliceRadius,
		};
	});

	// The numbers go with the slices as they are when built; in the empty scene the slices have no span yet.
	const numbers = ringNumbers({ data, ask, layer, slices, width, height, pie, fit });
	const drawn = (ask.empty ? slices.map((slice) => ({ ...slice, span: 0 })) : slices).flatMap((slice, series) => bordered(slice, series, ask));
	// The total comes with the last slice, after every step.
	const waiting = data.series.some((_one, series) => waits(series));
	const centre = pie ? [] : [centreOf(data, sizes, x, y, { ...ask, empty: ask.empty || waiting }, layer, inner, outer)];
	return { width, height, marks: [...drawn, ...numbers, ...centre], plot: { left: x - outer, top: y - outer, right: x + outer, bottom: y + outer } };
};
