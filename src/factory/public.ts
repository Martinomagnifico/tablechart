// The package: the same names as the published library, for `import` and for `Tablechart` of a script tag.
import "./factory.css";

export { createFactory as create, initFactory as init } from "./init";
export { defaultConfig } from "../js/config";
export { usePatterns } from "./patterns";
export { addFactoryType as addType } from "./types/registry";
export * as kit from "./kit";
export type { FactoryType as ChartType, TypeOn } from "./types/registry";
export type { DrawChart, DrawRow, DrawType, Sketch } from "./draw/types";
export type { Ask, Data } from "./data";
export type { Frame } from "./frame";
export type { Mark, Scene } from "./scene";
export type { TablechartChart, TablechartInstance } from "./chart-api";
export type { Config as TablechartConfig } from "../js/config";
