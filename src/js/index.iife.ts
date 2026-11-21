import { addType, create, defaultConfig, init, usePatterns } from "./index.js";
import * as kit from "./kit.js";

// For a <script> tag: `Tablechart.init()` and `Tablechart.create()`. The scripts of the additional types and the patterns use `addType`, `usePatterns` and `kit`.
(window as unknown as { Tablechart: unknown }).Tablechart = { init, create, defaultConfig, addType, usePatterns, kit };
