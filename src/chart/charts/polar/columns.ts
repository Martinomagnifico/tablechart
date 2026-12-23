// The columns of a polar chart: a wedge per series and category, side by side or stacked; wedges that touch look like an area.
import { type Ask, type Data, levelsOf } from "../../data";
import type { Arc, Segment } from "../../scene";
import { inkOf } from "../common";
import type { Circle } from "./circle";

export const polarColumns = (data: Data, ask: Ask, circle: Circle): (Arc | Segment)[] => {
	const levels = levelsOf(data, ask);
	const shown = data.series.flatMap((_one, series) => (ask.stacked || !ask.off.has(series) ? [series] : []));
	const width = circle.band * (ask.css?.polarFill ?? ask.barFill ?? 1);
	const each = ask.stacked ? width : width / Math.max(shown.length, 1);
	const touches = width >= circle.band - 1e-9;

	const wedges = data.values.flatMap((values, series) =>
		values.map((value, row): Arc => {
			const { from, to } = levels[series][row];
			const place = ask.stacked ? 0 : Math.max(shown.indexOf(series), 0);
			const off = ask.off.has(series);
			return {
				kind: "arc",
				key: `bar|${series}|${row}`,
				class: "tablechart-bar",
				style: inkOf(series),
				row,
				source: { series, row },
				opacity: value === null || (off && !ask.stacked) ? 0 : 1,
				stay: off && !ask.stacked,
				cx: circle.cx,
				cy: circle.cy,
				inner: circle.radiusOf(Math.min(from, to)),
				outer: circle.radiusOf(Math.max(from, to)),
				start: circle.angles[row] - width / 2 + place * each,
				span: each,
				data: touches ? { seamless: "" } : undefined,
			};
		})
	);

	if (!touches) return wedges;
	const lineWidth = ask.css?.seriesWidth ?? 2;
	// Wedges of one series are next to each other when they take the whole angle, alone or stacked; then each step has a line too.
	const steps = each >= circle.band - 1e-9 ? wedges.flatMap((wedge, index) => stepAfter(wedge, wedges, index, data.names.length, lineWidth)) : [];
	return [...wedges, ...wedges.map((wedge) => edgeOf(wedge, lineWidth)), ...steps];
};

/** The line along the side between a wedge and the next one of its series, inside the higher one, as the outer edges are inside theirs. */
const stepAfter = (wedge: Arc, wedges: Arc[], index: number, rows: number, lineWidth: number): Segment[] => {
	const next = wedges[index - wedge.row + ((wedge.row + 1) % rows)];
	if (!next || rows < 2) return [];
	const angle = wedge.start + wedge.span;
	const inward = ((next.outer > wedge.outer ? 1 : -1) * lineWidth) / 2;
	const at = (radius: number): [number, number] => [wedge.cx + Math.sin(angle) * radius + Math.cos(angle) * inward, wedge.cy - Math.cos(angle) * radius + Math.sin(angle) * inward];
	const [low, high] = [Math.min(wedge.outer, next.outer), Math.max(wedge.outer, next.outer)];
	const [x1, y1] = at(Math.max(low - lineWidth, 0));
	const [x2, y2] = at(high);
	const opacity = Math.min(wedge.opacity, next.opacity);
	return [{ kind: "segment", key: wedge.key.replace("bar|", "step|"), class: "tablechart-bar-step", style: wedge.style, row: wedge.row, opacity, stay: wedge.stay, x1, y1, x2, y2 }];
};

/** The outer edge of a wedge that touches the next one, as a line in its colour, over the light fill of all wedges. */
const edgeOf = (wedge: Arc, width: number): Arc => ({
	...wedge,
	key: wedge.key.replace("bar|", "edge|"),
	class: "tablechart-bar-edge",
	source: undefined,
	data: undefined,
	inner: Math.max(wedge.outer - width, wedge.inner),
});
