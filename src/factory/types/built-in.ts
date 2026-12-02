// Columns, bars, lines and areas, added through the same call as any other chart type.
import { barScene } from "../charts/bars";
import { lineScene } from "../charts/lines";
import { addFactoryType } from "./registry";

export const addBuiltInTypes = (): void => {
	addFactoryType("column", { scene: (data, ask, layer) => barScene(data, ask, layer, false), build: "rows", boxes: "column", twoAxes: true, mixes: true });
	addFactoryType("bar", { scene: (data, ask, layer) => barScene(data, ask, layer, true), build: "rows", boxes: "bar" });
	addFactoryType("line", { scene: (data, ask, layer) => lineScene(data, ask, layer, false), build: "sweep", lines: "line", twoAxes: true });
	addFactoryType("area", { scene: (data, ask, layer) => lineScene(data, ask, layer, true), build: "sweep", lines: "area", twoAxes: true });
};
