// Trend arrows and brackets as a change of a scene after its layout, with how far they reach past the chart, so it can make room.
import type { Ask, Data } from "../data";
import { textHeight, textWidth } from "../measure";
import type { Mark, Scene, Segment, Text } from "../scene";
import { bracketCourse, HEAD, type Placed, type Sizes, trendCourse } from "./change-place";
import type { ChangeSpec } from "./change-specs";
import { changeOf, changeRows, changeSeries, changeText, checkChange, rowValue } from "./change-value";
import { labelSize } from "./label";
import type { Area } from "./label-place";
import { alongOf, obstaclesOf } from "./obstacles";
import { outwardOf, type Reach } from "./outward";

export interface ChangeAsk {
	specs: ChangeSpec[];
	data: Data;
	ask: Ask;
	layer: Element;
}

// How wide an arrowhead is on each side of its line, as a share of its length.
const HEAD_WIDTH = 0.42;

const segmentOf = (key: string, classes: string, spec: ChangeSpec, opacity: number, [x1, y1]: [number, number], [x2, y2]: [number, number]): Segment => ({
	kind: "segment",
	key,
	class: classes,
	style: "",
	row: 0,
	opacity,
	data: { kind: spec.kind },
	x1,
	y1,
	x2,
	y2,
});

const textOf = (key: string, classes: string, spec: ChangeSpec, text: string, [left, top, width, height]: Area, opacity: number, late: boolean): Text => ({
	kind: "text",
	key,
	class: classes,
	style: "",
	row: 0,
	opacity,
	data: { kind: spec.kind },
	late: late || undefined,
	x: left + width / 2,
	y: top + height / 2,
	text,
});

// The pieces of a line that the next annotation keeps clear of, in pixels along the names.
const PIECE = 6;

/** What an annotation that comes later keeps clear of: the line of a trend in pieces, or the legs and the bar of a bracket. */
const courseReaches = ({ course, over }: Placed): Reach[] => {
	const [[first, start], [last, end]] = [course.from, course.to];

	if (over !== null) {
		const leg = (along: number, foot: number): Reach => ({ from: along - 1, to: along + 1, out: over, inner: foot });
		return [leg(first, start), leg(last, end), { from: Math.min(first, last), to: Math.max(first, last), out: over + 1, inner: over - 1 }];
	}

	const pieces = Math.max(1, Math.ceil(Math.abs(last - first) / PIECE));
	return Array.from({ length: pieces + 1 }, (_none, step) => {
		const [along, out] = [first + ((last - first) * step) / pieces, start + ((end - start) * step) / pieces];
		return { from: along - PIECE / 2, to: along + PIECE / 2, out: out + 1, inner: out - 1 };
	});
};

/** The label with the change for `{value}`; the author's own number is checked. */
const labelFor = (spec: ChangeSpec, from: number, to: number, ask: Ask): string => {
	const change = changeOf(spec, from, to);
	if (spec.text.includes("{value}")) return change === null ? "" : spec.text.split("{value}").join(changeText(change));
	if (change !== null && !ask.empty && (spec.kind === "bracket" || spec.years !== null)) checkChange(spec.text, change, from, to, spec);
	return spec.text;
};

/** The scene with its trend arrows and brackets over everything, and how many pixels they reach past its top, or its right on bars. */
export const withChanges = (scene: Scene, { specs, data, ask, layer }: ChangeAsk): { scene: Scene; overflow: number } => {
	if (!specs.length || !scene.value) return { scene, overflow: 0 };

	const value = scene.value;
	const outward = outwardOf(value.across);
	const reaches = obstaclesOf(scene, layer).map(outward.reachOf);
	const opacity = ask.empty ? 0 : 1;
	const [lines, heads, labels]: [Segment[], Segment[], Text[]] = [[], [], []];
	let most = Number.NEGATIVE_INFINITY;

	// Brackets first, close to their values, and the trend arrows over them.
	const order = [...specs.entries()].sort(([, one], [, other]) => Number(one.kind === "trend") - Number(other.kind === "trend"));

	for (const [index, spec] of order) {
		const series = changeSeries(spec, data, ask);
		const rows = changeRows(spec, data);
		if (series === null || !rows) continue;

		const ends = rows.map((row) => alongOf(scene, outward, series, row));
		const values = rows.map((row) => rowValue(data, ask, series, row));
		if (ends[0] === null || ends[1] === null || values[0] === null || values[1] === null) continue;

		const text = labelFor(spec, values[0], values[1], ask);
		const caption = spec.caption && text ? spec.caption : "";
		const sizes: Sizes = { label: text ? labelSize(text, layer) : [0, 0], caption: caption ? [textWidth(caption, layer, "tablechart-caption"), textHeight(layer, "tablechart-caption")] : null };
		const zero = value.atOf(series)(0);
		const base = value.across ? zero : -zero;
		const classes = spec.classes ? ` ${spec.classes}` : "";
		const along = ends as [number, number];

		const placed = spec.kind === "trend" ? trendCourse(along, base, reaches, spec.at, sizes, outward) : bracketCourse(along, base, reaches, sizes, outward);
		const { course, block } = placed;
		const tip = outward.screen(...course.to);

		// The line stops where its arrowhead starts.
		const length = Math.hypot(course.to[0] - course.from[0], course.to[1] - course.from[1]) || 1;
		const back: [number, number] = spec.kind === "trend" ? [course.to[0] - ((course.to[0] - course.from[0]) * HEAD) / length, course.to[1] - ((course.to[1] - course.from[1]) * HEAD) / length] : [course.to[0], course.to[1] + HEAD];
		const headBase = outward.screen(...back);
		const line = segmentOf(`${spec.kind}|${index}`, `tablechart-line${classes}`, spec, opacity, outward.screen(...course.from), headBase);

		if (placed.over !== null) line.bracket = { at: value.across ? placed.over : -placed.over, across: value.across };
		reaches.push(...courseReaches(placed));

		lines.push(line);
		heads.push({ ...segmentOf(`${spec.kind}-head|${index}`, `tablechart-head${classes}`, spec, opacity, headBase, tip), arrow: HEAD * HEAD_WIDTH });

		if (text) labels.push(textOf(`${spec.kind}-label|${index}`, `tablechart-badge${classes}`, spec, text, block.label, opacity, ask.empty));
		if (caption && block.caption) labels.push(textOf(`${spec.kind}-caption|${index}`, `tablechart-caption${classes}`, spec, caption, block.caption, opacity, ask.empty));
		if (text) reaches.push(block.reach);
		most = Math.max(most, block.reach.out, course.from[1], course.to[1], placed.over ?? most);
	}

	const marks: Mark[] = [...scene.marks, ...lines, ...heads, ...labels];
	return { scene: { ...scene, marks }, overflow: Math.max(0, Math.ceil(most - (value.across ? scene.width : 0))) };
};
