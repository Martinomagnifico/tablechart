// The factory: charts made from one scene per state, moved by one driver.
import "./factory.css";

export { factory, refreshFactory, replayFactory } from "./chart";
export { createFactory, initFactory } from "./init";
export { defaultConfig } from "../js/config";
export { usePatterns } from "./patterns";
export { addFactoryType as addType, typeOf } from "./types/registry";
export * as kit from "./kit";
