// One chart: a scene for every state, and one driver that moves between them, for the build, a toggle and a resize alike.
import { barScene } from "./charts/bars";
import { lineScene } from "./charts/lines";
import { type Ask, type Data, readData } from "./data";
import { mover } from "./engine/mover";
import { cssMover } from "./engine/css-mover";
import { stagger } from "./engine/stagger";
import { buildStart, resizeStart } from "./engine/starts";
import { makeLegend, markLegend } from "./legend";
import { legendOf } from "./legend-of";
import { withLineStyles } from "./line-styles";
import { insidePlacer, type Placer } from "./legend-inside";
import { inkCss, paint } from "./render/draw";
import { turnedOn } from "../js/shared/settings";
import { type Config, defaultConfig } from "../js/config";
import { adjusts, measureSurface } from "../js/colour/colour";
import { followScheme, onScheme } from "./colours";
import { endNameInks, insideInks } from "./ink";
import { edgeInks, type EdgeInks } from "./edge-inks";
import { snapOf } from "./snap";
import { paintPatterns, patternId, patternsOf } from "./patterns";
import type { Scene, Timing } from "./scene";
import { risingTime, settingsOf, staggeredTime, sweepTime } from "./timing";
import { sweepOf } from "./engine/sweep";

const SVG = "http://www.w3.org/2000/svg";


/** The series with `data-axis="right"`, on a column, line or area chart that also has series on the left. */
const rightSeriesOf = (data: Data, kind: string): ReadonlySet<number> => {
	const right = data.series.flatMap((one, series) => (one.axis === "right" ? [series] : []));
	if (!right.length) return new Set();

	if (!["column", "line", "area"].includes(kind) || right.length === data.series.length) {
		console.warn(`[Tablechart] data-axis="right" works on a column, line or area chart with series on both sides.`);
		return new Set();
	}

	return new Set(right);
};

/** `data-chart-axis` or the `axis` option: the numbers along the value axis, on the left unless it says `right`. */
const axisOf = (figure: HTMLElement, config: Config): "left" | "right" | null => {
	const asked = figure.getAttribute("data-chart-axis") ?? (config.axis === true ? "" : config.axis || null);
	if (asked === null || asked === "false") return null;
	return asked === "right" ? "right" : "left";
};

const still = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Above this many marks that can be seen, a chart is there at once: moving them all would make the frames slow.
const MOST_MOVING = 3000;

const shownCount = (scene: Scene): number => scene.marks.filter((mark) => mark.opacity > 0).length;

// How each chart builds again, by its figure.
const replays = new WeakMap<HTMLElement, () => void>();

// ---------------------------------------------------------------------------------------------------------------------------------

export const factory = (figure: HTMLElement, config: Config = defaultConfig): void => {
	const kind = figure.dataset.factory ?? "column";

	// Lines and areas rise from the baseline with all their points at once; columns and bars one row after the other.
	const staggered = kind !== "line" && kind !== "area";
	// Lines and areas have the look of each line from the headers or `data-chart-lines`.
	const table = readData(figure);
	const data = kind === "line" || kind === "area" ? { ...table, series: withLineStyles(figure, table.series, config.lines) } : table;
	const off = new Set<number>();

	const plot = document.createElement("div");
	plot.className = "tf-plot";
	const svg = document.createElementNS(SVG, "svg");
	const layer = document.createElement("div");
	layer.className = "tf-layer";
	plot.append(svg, layer);
	figure.style.setProperty("--_series-count", String(data.series.length));
	measureSurface(figure);
	// With an end colour, the series take steps from the start colour to it, as in the published library.
	figure.toggleAttribute("data-series-range", !!getComputedStyle(figure).getPropertyValue("--tablechart-series-color-end").trim());

	// A chart with series on two value axes is not stacked, and its scales reach zero.
	const right = rightSeriesOf(data, kind);
	const stacked = figure.hasAttribute("data-chart-stack") && !right.size;

	// Without a legend, lines and areas have their names at the ends of the lines, in a colour with enough contrast.
	const endNames = (kind === "line" || kind === "area") && data.series.length > 1 && !legendOf(figure, data, kind, right.size > 0, config);
	let nameInks = endNames ? endNameInks(figure, layer, data.series.length) : [];

	// Patterns from the separate import, on columns and bars: per series the id of its `<pattern>`.
	const patterns = patternsOf(figure, data, kind, config);
	const patternIds = patterns?.map((pattern, series) => (pattern === "none" ? null : patternId(figure, series)));

	const ask = (empty = false): Ask => ({
		off,
		empty,
		stacked,
		smooth: (figure.getAttribute("data-chart-shape") ?? config.shape) === "smooth",
		// Lines reach zero, as in the published library; only a type such as candlesticks will float.
		floats: false,
		right,
		width: plot.clientWidth,
		axis: axisOf(figure, config),
		grid: turnedOn(figure, "data-chart-grid", config.grid),
		ticks: turnedOn(figure, "data-chart-ticks", config.ticks),
		inks,
		edges,
		patterns: patternIds,
		endNames,
		nameInks,
		halos: adjusts(figure, "texthalos"),
		snap: edges?.inks.some(Boolean) ? snapOf(svg) : undefined,
	});

	// A legend inside the plot finds its corner at a build and a resize (`search`), and keeps it at a toggle.
	let placeLegend: Placer = (scene) => scene;

	const sceneOf = (empty = false, search = false): Scene =>
		placeLegend(kind === "line" || kind === "area" ? lineScene(data, ask(empty), layer, kind === "area") : barScene(data, ask(empty), layer, kind === "bar"), search && !empty);

	// `data-factory-driver="css"` on the figure or around it moves the marks with CSS transitions, to compare the two drivers.
	const css = figure.closest("[data-factory-driver]")?.getAttribute("data-factory-driver") === "css";
	const canvas = { svg, layer };

	const move = css
		? cssMover((scene, moving, coming) => paint(canvas, scene, moving, coming), () => void svg.getBoundingClientRect())
		: mover((scene) => paint(canvas, scene));
	// A toggle or resize takes the element time, with the ease of a toggle; the build its own time and ease.
	const timing = (target: Scene, build?: Timing): Timing | null =>
		still() || shownCount(target) > MOST_MOVING ? null : (build ?? { duration: settingsOf(figure).element });

	// A build goes to the chart with columns and bars one row after the other; no text moves.
	const rebuild = () => {
		const scene = sceneOf(false, true);
		const settings = settingsOf(figure);
		const count = scene.marks.reduce((most, mark) => Math.max(most, mark.row + 1), 1);
		const start = buildStart(sceneOf(true), move.shown(), scene);

		// Lines and areas sweep in from the left, or with `data-chart-animate="grow"` rise as a whole.
		if (!staggered && figure.getAttribute("data-chart-animate") !== "grow") {
			const time = sweepTime(settings, count);
			const [from, target] = sweepOf(start, scene, time);
			move.go(target, from, timing(target, { duration: time.duration, ease: settings.ease }));
			return;
		}

		const time = staggered ? staggeredTime(settings, count) : risingTime(settings);
		const target = staggered ? stagger(scene, time.stagger / time.duration) : scene;
		move.go(target, buildStart(sceneOf(true), move.shown(), target), timing(target, { duration: time.duration, ease: settings.ease }));
	};

	const toggle = (series: number) => {
		if (off.has(series)) off.delete(series);
		else if (data.series.length - off.size > 1) off.add(series);
		if (legend) markLegend(legend, off);
		const target = sceneOf();
		move.go(target, null, timing(target));
	};

	const choice = legendOf(figure, data, kind, right.size > 0, config);
	const legend = choice && makeLegend({ names: data.series.map((one) => one.name), samples: choice.samples, toggles: choice.toggles, press: toggle });
	figure.querySelector(":scope > table")?.before(plot);

	// The colours of the numbers inside stack parts, chosen again after a switch between light and dark.
	let inks = insideInks(figure, layer, data.series.length);

	// Columns and bars with too little contrast get edges, and the squares of the legend with them.
	const edgesNow = (): EdgeInks | undefined => (kind === "column" || kind === "bar" ? edgeInks(figure, layer, svg, data.series.length) : undefined);
	let edges = edgesNow();

	const markEdges = () => {
		for (const [series, item] of Array.from(legend?.children ?? []).entries()) {
			const ink = !patternIds?.[series] && edges?.inks[series];
			if (ink) (item as HTMLElement).style.setProperty("--_edge", inkCss(ink));
			else (item as HTMLElement).style.removeProperty("--_edge");
		}
	};

	markEdges();

	onScheme(() => {
		if (patterns) paintPatterns(figure, svg, layer, legend, patterns);
		if (endNames) nameInks = endNameInks(figure, layer, data.series.length);
		const chosen = insideInks(figure, layer, data.series.length);
		const chosenEdges = edgesNow();
		if (chosen.join() === inks.join() && JSON.stringify(chosenEdges) === JSON.stringify(edges)) return;
		[inks, edges] = [chosen, chosenEdges];
		markEdges();
		move.go(sceneOf(waiting));
	});
	// Below the chart, at the top between the title and the plot, or inside the plot in a free corner.
	if (legend && choice?.place === "top") {
		legend.dataset.place = "top";
		plot.before(legend);
	} else if (legend) plot.after(legend);

	if (patterns) paintPatterns(figure, svg, layer, legend, patterns);

	if (legend && choice?.place === "inside") {
		placeLegend = insidePlacer(figure, plot, legend, layer);
		sceneOf(false, true);
	}

	// Waiting in the empty scene; the build moves from there, as a toggle does from the scene before it.
	let waiting = true;
	move.go(sceneOf(true));

	// It builds once it is in view; a move that goes out of view, or that is printed, is at its end at once.
	const build = (entries: IntersectionObserverEntry[]) => {
		if (!waiting || !entries.some((entry) => entry.isIntersecting)) return;
		waiting = false;
		rebuild();
	};

	const view = new IntersectionObserver((entries) => {
		if (!entries.some((entry) => entry.isIntersecting)) move.finish();
		build(entries);
	}, { threshold: 0.3 });

	// A chart taller than about three screens never has 30% of it in view, so it also builds once it reaches the middle of the screen.
	const middle = new IntersectionObserver(build, { rootMargin: "-35% 0px -35% 0px" });

	view.observe(figure);
	middle.observe(figure);
	window.addEventListener("beforeprint", move.finish);

	// From the empty scene again, as the first build.
	replays.set(figure, () => {
		waiting = false;
		rebuild();
	});

	// A new width is a new layout: every mark is at its new place at once, and only a text that comes or goes fades.
	let width = plot.clientWidth;

	// A chart scaled on the screen, such as a slide deck going fullscreen, puts its edges on whole pixels again, at once.
	let scale = snapOf(svg)?.scale;

	window.addEventListener("resize", () => {
		const now = snapOf(svg)?.scale;
		if (!edges?.inks.some(Boolean) || !now || !scale || Math.abs(now / scale - 1) < 0.002) return;
		scale = now;
		move.go(sceneOf(waiting));
	});

	new ResizeObserver(() => {
		if (plot.clientWidth === width) return;
		width = plot.clientWidth;
		const target = sceneOf(waiting, true);
		const moving = timing(target);
		move.go(target, resizeStart(move.shown(), target), moving && { ...moving, keepClock: true });
	}).observe(plot);
};

/** Builds the charts in `root` again, or `root` itself if it is a chart. */
export const replayFactory = (root: ParentNode = document): void => {
	const figures = root instanceof HTMLElement && replays.has(root) ? [root] : Array.from(root.querySelectorAll<HTMLElement>("figure[data-factory]"));
	for (const figure of figures) replays.get(figure)?.();
};

/** Every figure with `data-factory` in `root`. */
export const initFactory = (options: Partial<Config> = {}, root: ParentNode = document): void => {
	const config: Config = { ...defaultConfig, ...options };
	followScheme();
	for (const figure of root.querySelectorAll<HTMLElement>("figure[data-factory]")) factory(figure, config);
};
