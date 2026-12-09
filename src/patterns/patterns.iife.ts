import { patterns } from "./patterns";

// For a <script> tag after the one of Tablechart: the patterns are there for `Tablechart.init()`.
type Using = { usePatterns: (module: typeof patterns) => void } | undefined;
(window as unknown as { Tablechart?: Using }).Tablechart?.usePatterns(patterns);
