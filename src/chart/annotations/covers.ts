// Over a column on which a reference line has too little contrast, the line is in the background colour. Each such column has a copy in
// two masks of that line: one shows the line in the background colour there, the other hides the line itself. The copies move and fade
// with their columns, so the line changes colour exactly where a column is on each frame.
import type { Box, Mark, Segment } from "../scene";

// Larger than any chart: where the line itself shows.
const ALL = 100000;

/** The copies of the columns that line `line` covers in both its masks, and the whole plot in the one of the line itself; none if it covers no column. */
export const coverMasks = (marks: Mark[], covered: readonly boolean[], line: number | string): Box[] => {
	const boxes = marks.filter((mark): mark is Box => mark.kind === "box" && mark.key.startsWith("bar|") && !!covered[mark.source?.series ?? -1]);
	if (!boxes.length) return [];

	const [cover, uncover] = [`cover|${line}`, `uncover|${line}`];
	const copy = (box: Box, into: string, on: boolean): Box => ({ ...box, key: `${into}|${box.key}`, class: `tablechart-mask-${on ? "on" : "off"}`, style: "", data: undefined, source: undefined, into });
	const whole: Box = { kind: "box", key: `${uncover}|all`, class: "tablechart-mask-on", style: "", row: 0, opacity: 1, x: -ALL, y: -ALL, width: 2 * ALL, height: 2 * ALL, into: uncover };
	return [whole, ...boxes.map((box) => copy(box, uncover, false)), ...boxes.map((box) => copy(box, cover, true))];
};

/** The line in its masks: itself where it covers no column, and its copy in the background colour over those columns. */
export const coveredLine = (line: Segment, index: number | string): Segment[] => [
	{ ...line, mask: `uncover|${index}` },
	{ ...line, key: `${line.key}|cover`, data: { ...line.data, kind: "cover" }, mask: `cover|${index}` },
];
