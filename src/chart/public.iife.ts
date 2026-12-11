import { addType, create, defaultConfig, init, kit, usePatterns, useSummary, useSvg } from "./public";

// For a <script> tag: `Tablechart.init()` and `Tablechart.create()`. The scripts of the additional types, the summary, the patterns and SVG export use the rest.
(window as unknown as { Tablechart: unknown }).Tablechart = { init, create, defaultConfig, addType, usePatterns, useSummary, useSvg, kit };
