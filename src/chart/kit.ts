// What a chart type outside the library may use. An additional type imports only this and types, so a script tag gets it from the main script.
export { LIBRARY_NAME } from "./config";
export { scaleOf, thin } from "./scale/axis";
export { decimalsIn, splitSign } from "./shared/format";
export { avoidCollisions } from "./layout/collision";
export { adjusts, inkerOf, markOf } from "./colour/colour";
export { css, resolve, rgbOf } from "./colour/core/rgb";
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
export { readSeries, readTable } from "./source/read-table";
export { contrastOf, type Method, methodOf } from "./colour/core/methods";
export { BLACK, WHITE } from "./colour/core/pick";
export { patternShade } from "./shade";
export { cssLength } from "./shared/settings";
