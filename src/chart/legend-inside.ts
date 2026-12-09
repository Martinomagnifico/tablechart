// Puts the legend inside the plot, in a free corner, or below the chart when none is free. A toggle keeps it where it is.
import type { CssSettings } from "./css-settings";
import { legendSize, textHeight, textWidth } from "./measure";
import { CORNERS, clearFor, type Spot, spotOf } from "./place/legend-corner";
import type { Scene, Text } from "./scene";

/** A function that places the legend for a scene, and gives the scene with its gridlines cleared around it. */
export type Placer = (scene: Scene, search: boolean, css: CssSettings) => Scene;

export const insidePlacer = (plot: HTMLElement, legend: HTMLElement, layer: HTMLElement): Placer => {
	let spot: Spot | null = null;
	const sizeOf = (text: Text): [number, number] => [textWidth(text.text, layer, text.class) * (text.fit ?? 1), textHeight(layer, text.class)];

	// In the plot to be measured, then at its corner or back below the chart.
	const find = (scene: Scene, gap: number) => {
		legend.dataset.place = "inside";
		plot.append(legend);
		const order = spot ? [spot.corner, ...CORNERS.filter((corner) => corner !== spot?.corner)] : CORNERS;
		spot = spotOf(scene, legendSize(legend), gap, order, sizeOf);
	};

	return (scene, search, css) => {
		if (search) find(scene, css.legendInset);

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
