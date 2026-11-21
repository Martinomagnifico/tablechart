import { patterns } from "./patterns";

// For a <script> tag after the one of Tablechart: the patterns are there for `Tablechart.init()`.
(window as unknown as { Tablechart: { usePatterns: (module: typeof patterns) => void } }).Tablechart.usePatterns(patterns);
