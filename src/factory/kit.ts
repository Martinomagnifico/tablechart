// What a chart type outside the factory may use. An additional type imports only this and types, so a script tag gets it from the factory.
export { LIBRARY_NAME } from "../js/config";
export { scaleOf, thin } from "../js/scale/axis";
export { decimalsIn } from "../js/shared/format";
export { avoidCollisions } from "../js/layout/collision";
export { inkerOf } from "../js/colour/colour";
export { rgbOf } from "../js/colour/core/rgb";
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
