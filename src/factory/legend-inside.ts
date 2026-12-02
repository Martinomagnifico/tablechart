// Puts the legend inside the plot, in a free corner, or below the chart when none is free. A toggle keeps it where it is.
import { cssLength } from "../js/shared/settings";
import { textHeight, textWidth } from "./measure";
import { CORNERS, clearFor, type Spot, spotOf } from "./place/legend-corner";
import type { Scene, Text } from "./scene";

/** A function that places the legend for a scene, and gives the scene with its gridlines cleared around it. */
export type Placer = (scene: Scene, search: boolean) => Scene;

export const insidePlacer = (figure: HTMLElement, plot: HTMLElement, legend: HTMLElement, layer: HTMLElement): Placer => {
	let spot: Spot | null = null;
	const sizeOf = (text: Text): [number, number] => [textWidth(text.text, layer, text.class) * (text.fit ?? 1), textHeight(layer, text.class)];

	// In the plot to be measured, then at its corner or back below the chart.
	const find = (scene: Scene) => {
		legend.dataset.place = "inside";
		plot.append(legend);
		const gap = cssLength(figure, 1, "--tablechart-legend-inset", "8px") ?? 8;
		const order = spot ? [spot.corner, ...CORNERS.filter((corner) => corner !== spot?.corner)] : CORNERS;
		spot = spotOf(scene, [legend.offsetWidth, legend.offsetHeight], gap, order, sizeOf);
	};

	return (scene, search) => {
		if (search) find(scene);

		if (!spot) {
			delete legend.dataset.place;
			plot.after(legend);
			return scene;
		}

		legend.dataset.corner = spot.corner;
		legend.style.left = `${spot.box[0]}px`;
		legend.style.top = `${spot.box[1]}px`;
		return clearFor(scene, spot);
	};
};
