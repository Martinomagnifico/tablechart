// One chart: a scene for every state, and one driver that moves between them, for the build, a toggle and a resize alike.
import { barScene } from "./charts/bars";
import { lineScene } from "./charts/lines";
import { type Ask, type Data, readData } from "./data";
import { mover } from "./engine/mover";
import { cssMover } from "./engine/css-mover";
import { stagger } from "./engine/stagger";
import { buildStart, resizeStart } from "./engine/starts";
import { makeLegend, markLegend } from "./legend";
import { paint } from "./render/draw";
import { turnedOn } from "../js/shared/settings";
import { measureSurface } from "../js/colour/colour";
import { followScheme, onScheme } from "./colours";
import { insideInks } from "./ink";
import type { Scene, Timing } from "./scene";

const SVG = "http://www.w3.org/2000/svg";

// The stagger of the build: rows start one after the other, together over at most this share of the move.
const SPREAD = 0.6;
const STEP = 0.08;

// Without `--tablechart-animation-element-duration`, in milliseconds: a toggle or resize is quicker than the build, as in the published library.
const BUILD_TIME = 600;
const CHANGE_TIME = 400;

/** How long a move takes: `--tablechart-animation-element-duration` at `--tablechart-animation-speed`. */
const moveTime = (figure: HTMLElement, fallback: number): number => {
	const style = getComputedStyle(figure);
	const speed = Number.parseFloat(style.getPropertyValue("--tablechart-animation-speed")) || 1;
	const time = style.getPropertyValue("--tablechart-animation-element-duration").trim();
	const value = Number.parseFloat(time);
	return (Number.isFinite(value) ? (time.endsWith("ms") ? value : value * 1000) : fallback) / speed;
};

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

/** `data-chart-axis`: the numbers along the value axis, on the left unless it says `right`. */
const axisOf = (figure: HTMLElement): "left" | "right" | null => {
	const asked = figure.getAttribute("data-chart-axis");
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

export const factory = (figure: HTMLElement): void => {
	const kind = figure.dataset.factory ?? "column";

	// Lines and areas rise from the baseline with all their points at once; columns and bars one row after the other.
	const staggered = kind !== "line" && kind !== "area";
	const data = readData(figure);
	const off = new Set<number>();

	const plot = document.createElement("div");
	plot.className = "tf-plot";
	const svg = document.createElementNS(SVG, "svg");
	const layer = document.createElement("div");
	layer.className = "tf-layer";
	plot.append(svg, layer);
	figure.style.setProperty("--_series-count", String(data.series.length));
	measureSurface(figure);

	// A chart with series on two value axes is not stacked, and its scales reach zero.
	const right = rightSeriesOf(data, kind);
	const stacked = figure.hasAttribute("data-chart-stack") && !right.size;

	const ask = (empty = false): Ask => ({
		off,
		empty,
		stacked,
		smooth: figure.getAttribute("data-chart-shape") === "smooth",
		floats: kind === "line" && !stacked && !right.size,
		right,
		width: plot.clientWidth,
		axis: axisOf(figure),
		grid: turnedOn(figure, "data-chart-grid", false),
		inks,
	});

	const sceneOf = (empty = false): Scene =>
		kind === "line" || kind === "area" ? lineScene(data, ask(empty), layer, kind === "area") : barScene(data, ask(empty), layer, kind === "bar");

	// `data-factory-driver="css"` on the figure or around it moves the marks with CSS transitions, to compare the two drivers.
	const css = figure.closest("[data-factory-driver]")?.getAttribute("data-factory-driver") === "css";
	const canvas = { svg, layer };

	const move = css
		? cssMover((scene, moving, coming) => paint(canvas, scene, moving, coming), () => void svg.getBoundingClientRect())
		: mover((scene) => paint(canvas, scene));
	const timing = (target: Scene, fallback = CHANGE_TIME): Timing | null =>
		still() || shownCount(target) > MOST_MOVING ? null : { duration: moveTime(figure, fallback) };

	// A build goes to the chart with columns and bars one row after the other; no text moves.
	const rebuild = () => {
		const target = staggered ? stagger(sceneOf(), Math.min(STEP, SPREAD / data.names.length)) : sceneOf();
		move.go(target, buildStart(sceneOf(true), move.shown(), target), timing(target, BUILD_TIME));
	};

	const toggle = (series: number) => {
		if (off.has(series)) off.delete(series);
		else if (data.series.length - off.size > 1) off.add(series);
		if (legend) markLegend(legend, off);
		const target = sceneOf();
		move.go(target, null, timing(target));
	};

	const legend = data.series.length > 1 ? makeLegend(data.series.map((one) => one.name), toggle) : null;
	figure.querySelector(":scope > table")?.before(plot);

	// The colours of the numbers inside stack parts, chosen again after a switch between light and dark.
	let inks = insideInks(figure, layer, data.series.length);

	onScheme(() => {
		const chosen = insideInks(figure, layer, data.series.length);
		if (chosen.join() === inks.join()) return;
		inks = chosen;
		move.go(sceneOf(waiting));
	});
	if (legend) plot.after(legend);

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

	new ResizeObserver(() => {
		if (plot.clientWidth === width) return;
		width = plot.clientWidth;
		const target = sceneOf(waiting);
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
export const initFactory = (root: ParentNode = document): void => {
	followScheme();
	for (const figure of root.querySelectorAll<HTMLElement>("figure[data-factory]")) factory(figure);
};
