// The package: the same names as the published library, for `import` and for `Tablechart` of a script tag.
import "./tablechart.css";

export { create, init } from "./init";
export { defaultConfig } from "./config";
export { usePatterns } from "./patterns";
export { useSummary } from "./summary-hook";
export { useSvg } from "./svg-hook";
export { addType } from "./types/registry";
export * as kit from "./kit";
export type { ChartType, TypeOn } from "./types/registry";
export type { DrawChart, DrawRow, DrawShape, DrawType } from "./draw/types";
export type { Ask, Data } from "./data";
export type { Frame } from "./frame";
export type { Mark, Scene } from "./scene";
export type { TablechartChart, TablechartInstance } from "./chart-api";
export type { Config as TablechartConfig, MenuAction, MenuLabels } from "./config";
export type { SummaryModule } from "./summary-hook";
export type { SvgExporter } from "./svg-hook";
