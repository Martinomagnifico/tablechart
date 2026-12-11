import { Summary, summary } from "./summary";

// For a <script> tag after the one of Tablechart: registers for `Tablechart.init()` and keeps `Tablechart.Summary` working.
type Host = { Summary?: typeof Summary; useSummary?: (mod: typeof summary) => void };
const target = (window as unknown as { Tablechart?: Host }).Tablechart;
if (target) {
	target.Summary = Summary;
	target.useSummary?.(summary);
}
