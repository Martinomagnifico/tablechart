// The warnings of one chart in the console, once, unless `checks` turns them off: the colours of its parts at once, its text once
// it is built, and colours that look alike with `debug`.
import type { Config } from "../config";
import { debug } from "../shared/debug";
import type { BorderInks } from "../border-inks";
import type { Scene } from "../scene";
import { checkAlike } from "./alike";
import { checkContrast } from "./parts";
import { checksOn } from "./switches";
import { checkTextContrast } from "./text";

export interface RunAsk {
	/** The names of the series and of the rows. */
	names: string[];
	rows: string[];

	/** Columns or bars, and which of them; the series that are lines over columns. */
	boxes: boolean;
	shape: "column" | "bar" | "slice";

	/** The series are the kinds of columns of a waterfall, which differ by their direction too. */
	kinds?: boolean;
	lines: ReadonlySet<number>;
	stacked: boolean;
	borders?: BorderInks;

	/** The pattern of each series, from the separate import, if any. */
	patterns: string[] | null;
	patterned: boolean[];
}

/** Checks the parts now; the text is checked by the function it gives, once, with the built scene. */
export const startChecks = (figure: HTMLElement, layer: HTMLElement, config: Config, ask: RunAsk): ((scene: Scene) => void) => {
	const { names, boxes, lines, stacked, patterned } = ask;
	const contrast = checksOn(figure, config, "contrast");

	if (contrast) {
		const borders = names.map((_name, series) => ask.borders?.inks[series] ?? null);
		checkContrast(figure, layer, { names, bars: boxes, slices: ask.shape === "slice", kinds: ask.kinds, lines, stacked, borders, patterned });
	}

	if (boxes && !ask.kinds && debug.enabled && checksOn(figure, config, "similarcolours")) checkAlike(figure, layer, names, ask.patterns);
	let done = !contrast;

	return (scene) => {
		if (done) return;
		done = true;
		checkTextContrast(figure, layer, scene, { names: ask.rows, shape: ask.shape, stacked, patterned });
	};
};
