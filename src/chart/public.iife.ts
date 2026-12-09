import { addType, create, defaultConfig, init, kit, usePatterns } from "./public";

// For a <script> tag: `Tablechart.init()` and `Tablechart.create()`. The scripts of the additional types, the summary and the patterns use the rest.
(window as unknown as { Tablechart: unknown }).Tablechart = { init, create, defaultConfig, addType, usePatterns, kit };
