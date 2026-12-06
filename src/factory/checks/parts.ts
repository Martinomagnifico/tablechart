// Warnings in the console, as in the published library: a series (or its edge) with too little contrast with the background, and,
// in a stack, a part with too little contrast with the gap next to it, which has the colour of the background.
import { LIBRARY_NAME } from "../../js/config";
import { surfaceOf } from "../../js/colour/colour";
import { methodWithWords } from "../../js/colour/contrast";
import { type Colour, over, resolve } from "../../js/colour/core/rgb";
import { inkOf } from "../charts/common";
import { isMuted } from "../highlight";

export interface CheckAsk {
	names: string[];
	bars: boolean;
	stacked: boolean;

	/** The series are the slices of a donut or pie, or the kinds of columns of a waterfall. */
	slices?: boolean;
	kinds?: boolean;

	/** The series that are lines over the columns. */
	lines?: ReadonlySet<number>;

	/** Per series: the colour of its edge, if it has one, and whether it has a pattern, which has a contrast of its own. */
	edges: (Colour | null)[];
	patterned: boolean[];
}

/** Warns once per series and once per gap that has too little contrast. */
export const checkContrast = (figure: HTMLElement, layer: HTMLElement, ask: CheckAsk): void => {
	const method = methodWithWords(figure);
	const surface = surfaceOf(figure).slice(0, 3);
	const probe = document.createElement("span");
	layer.append(probe);

	const fills = ask.names.map((_name, series) => {
		probe.setAttribute("style", inkOf(series));
		return over(resolve(probe, "var(--_color)"), surface).slice(0, 3);
	});

	probe.remove();
	const weak = (contrast: number) => Math.abs(contrast) < method.part;
	const warn = (what: string, contrast: number, against: string) =>
		console.warn(`[${LIBRARY_NAME}] ${what} a contrast of ${method.show(contrast)} with ${against}. It needs at least ${method.need(method.part, contrast)} (${method.partRule}).`, figure);

	ask.names.forEach((name, series) => {
		if (ask.patterned[series] || isMuted(figure, series)) return;
		const edge = ask.edges[series];
		const contrast = method.measure(edge ? over(edge, fills[series]) : fills[series], surface);
		if (!weak(contrast)) return;
		const border = edge ? " a border with" : "";
		const what = ask.kinds ? `The ${name} have${border}` : ask.slices ? `Slice "${name}" has${border}` : ask.bars && !ask.lines?.has(series) ? `The bars of column "${name}" have${border}` : `Line "${name}" has`;
		warn(what, contrast, "the background");
	});

	if (!ask.bars || !ask.stacked) return;

	// The gap between two parts has the colour of the background, so the weaker of the two parts next to it counts.
	const parts = ask.names.flatMap((_name, series) => (ask.lines?.has(series) ? [] : [series]));

	parts.slice(1).forEach((upper, place) => {
		const lower = parts[place];
		const pair = [lower, upper].filter((series) => !ask.patterned[series]);
		const [contrast, series] = pair.map((one): [number, number] => [method.measure(fills[one], surface), one]).sort((first, second) => Math.abs(first[0]) - Math.abs(second[0]))[0] ?? [];
		if (contrast === undefined || !weak(contrast)) return;
		warn(`In a stack, the gap between "${ask.names[lower]}" and "${ask.names[upper]}" has`, contrast, `"${ask.names[series]}"`);
	});
};
