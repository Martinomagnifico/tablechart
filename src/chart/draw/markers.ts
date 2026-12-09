import type { Series } from "../public-types";

export type Shape = "circle" | "square" | "diamond" | "triangle" | "none";
const SHAPES: Shape[] = ["circle", "square", "diamond"];

export interface Marker {
	shape: Shape;
	open: boolean;
}

/** Filled circle, open circle, filled square, and so on; `data-marker` on the column header sets another, or `none` for no points. */
export const markerOf = (series: Series[], seriesIndex: number): Marker => {
	const own = series[seriesIndex]?.marker?.toLowerCase().split(/\s+/) ?? [];
	if (own.includes("none")) return { shape: "none", open: false };
	const asked = SHAPES.find((shape) => own.includes(shape));

	return {
		shape: asked ?? SHAPES[Math.floor(seriesIndex / 2) % SHAPES.length],
		open: own.includes("open") || (!own.includes("filled") && !asked && seriesIndex % 2 === 1),
	};
};
