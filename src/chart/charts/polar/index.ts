// A column, line or area chart in a circle (`data-chart-polar`): the categories go round, the values go out from the middle.
import type { Ask, Data } from "../../data";
import type { Scene } from "../../scene";
import type { ChartType } from "../../types/registry";
import { circleOf } from "./circle";
import { polarColumns } from "./columns";
import { polarFrame } from "./frame";
import { polarLines } from "./lines";
import { polarAreas, polarRowAt } from "./pointing";

type Kind = "column" | "line" | "area";

export const polarScene = (data: Data, ask: Ask, layer: Element, kind: Kind): Scene => {
	const columns = kind === "column";
	const circle = circleOf(data, ask, layer, columns);
	const round = (ask.css?.polarGrid ?? (columns ? "circle" : "polygon")) === "circle";
	const { under, over } = polarFrame(data, ask, circle, layer, round);
	const marks = columns ? polarColumns(data, ask, circle) : polarLines(data, ask, circle, kind === "area");
	const { cx, cy, radius } = circle;
	return { width: circle.width, height: circle.height, marks: [...under, ...marks, ...over], plot: { left: cx - radius, top: cy - radius, right: cx + radius, bottom: cy + radius } };
};

// One polar type per type, so a resize finds the same one.
const made = new WeakMap<ChartType, ChartType | null>();
const polarTypes = new WeakSet<ChartType>();

const polarOf = (type: ChartType, name: string): ChartType | null => {
	const kind: Kind | null = type.boxes === "column" && !type.kinds ? "column" : (type.lines ?? null);

	if (!kind || type.slices || type.stacked || type.floats) {
		console.warn(`[Tablechart] A ${name} chart cannot be polar: only column, line and area charts can.`);
		return null;
	}

	return {
		...type,
		scene: (data, ask, layer) => polarScene(data, ask, layer, kind),
		build: "rows",
		mixes: false,
		twoAxes: false,
		crosshair: false,
		minBand: undefined,
		pointing: { rowAt: polarRowAt, areas: polarAreas, leavesOut: () => true, inOrder: true, nearest: true },
	};
};

/** The type of a polar chart on a column, line or area chart; null, with a warning, for another type. */
export const polarTypeOf = (type: ChartType, name: string): ChartType | null => {
	if (!made.has(type)) {
		const polar = polarOf(type, name);
		made.set(type, polar);
		if (polar) polarTypes.add(polar);
	}

	return made.get(type) ?? null;
};

export const isPolar = (type: ChartType): boolean => polarTypes.has(type);
