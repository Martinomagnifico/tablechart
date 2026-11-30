import { patterns } from "./patterns";

// For a <script> tag after the one of Tablechart: the patterns are there for `Tablechart.init()`, and for the factory if it is on the page.
type Using = { usePatterns: (module: typeof patterns) => void } | undefined;
const page = window as unknown as { Tablechart?: Using; TablechartFactory?: Using };
page.Tablechart?.usePatterns(patterns);
page.TablechartFactory?.usePatterns(patterns);
