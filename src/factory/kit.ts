// What a chart type outside the factory may use. An additional type imports only this and types, so a script tag gets it from the factory.
export { LIBRARY_NAME } from "../js/config";
export { scaleOf, thin } from "../js/scale/axis";
export { decimalsIn, splitSign } from "../js/shared/format";
export { avoidCollisions } from "../js/layout/collision";
export { adjusts, inkerOf, markOf } from "../js/colour/colour";
export { css, resolve, rgbOf } from "../js/colour/core/rgb";
export { PLAIN_CSS } from "./css-settings";
export { written } from "./format";
export { plotHeightOf, upright } from "./frame";
export { dashOf, textHeight, textSize, textWidth, wrappedHeight } from "./measure";
export { line } from "./charts/axes";
export { nameKey } from "./charts/common";
export { groupOf } from "./charts/group";
export { rowsAndAxes } from "./charts/rows-and-axes";
export { crosses } from "./annotations/clear-inside";
export { labelMarkup, plainOf } from "./annotations/label-markup";
export { rowAt } from "./interaction/rows";
export { CROSS, lineOf, nameOf, sizeOf, VALUE, valueX } from "./interaction/crosshair";

// For the summary and patterns scripts, which take these from `Tablechart.kit`.
export { readSeries, readTable } from "../js/build/read-table";
export { contrastOf, type Method, methodOf } from "../js/colour/core/methods";
export { BLACK, WHITE } from "../js/colour/core/pick";
export { cssLength } from "../js/shared/settings";
