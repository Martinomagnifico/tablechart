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
import { NUMBER_FROM, ringNumbers } from "./ring-numbers";
import { NAMES_LEAST } from "./names-wrap";

// The height of the plot as a share of its width, as in the published library.
const ASPECT = 0.66;

// The gap between slices is set for a ring this many pixels across the middle to the outside (a donut 500px wide).
const RING_REFERENCE = 250;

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

/**
 * The radius of the ring, with room all round for a number outside it and its leader, as in the published library, and at the sides
 * for the widest number. Where that room makes the ring smaller, the numbers first get smaller, down to the least size of names.
 */
const ringRoom = (data: Data, layer: Element, width: number, height: number, inside: boolean): { outer: number; fit: number } => {
	const line = textHeight(layer, "tablechart-value");
	const widest = inside ? 0 : Math.max(0, ...data.series.map((_one, series) => textWidth(written(data.values[series][0] ?? 0, data.formats[series]), layer, "tablechart-value")));
	const high = (fit: number) => height / 2 - (line * fit * 1.2 + 10);
	const wide = (fit: number) => width / 2 - Math.max(widest * fit + NUMBER_FROM + 2, line * fit * 1.2 + 10);

	let fit = 1;
	while (fit > NAMES_LEAST && wide(fit) < high(fit)) fit = Math.max(NAMES_LEAST, fit - 0.05);
	return { outer: Math.max(Math.min(wide(fit), high(fit), width / 2, height / 2), 10), fit };
};

export const ringScene = (data: Data, ask: Ask, layer: Element, pie: boolean): Scene => {
	const css = ask.css ?? PLAIN_CSS;
	const width = ask.width;
	// A most height comes first, as wide as it is high; without one, a share of the width.
	const [least, most] = css.heights;
	const [shared] = plotHeightOf(css, width, ASPECT);
	const height = css.fill === undefined && css.ownMost !== undefined ? Math.min(Math.max(Math.min(width, css.ownMost), least), most) : shared;

	const { outer, fit } = ringRoom(data, layer, width, height, pie && ask.labels !== "outside");
	const inner = pie ? 0 : outer * (1 - (ask.ringFill ?? 0.42));
	const [x, y] = [width / 2, height / 2];

	// A slice that is off keeps its place with no length; one that waits for its step keeps its room, empty, as published.
	const waits = (series: number) => !!ask.waiting?.(series, 0);
	const sizes = data.values.map((values, series) => (ask.off.has(series) ? 0 : Math.abs(values[0] ?? 0)));
	const whole = sizes.reduce((all, size) => all + size, 0);

	// One slice alone is a whole ring, without a gap.
	const showing = sizes.filter((size, series) => size > 0 && !waits(series)).length;
	const gap = showing > 1 ? (css.sliceGap * outer) / RING_REFERENCE : 0;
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
