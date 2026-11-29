// One chart: a scene for every state, and one driver that moves between them, for the build, a toggle and a resize alike.
import { barScene } from "./charts/bars";
import { lineScene } from "./charts/lines";
import { type Ask, readData } from "./data";
import { mover } from "./engine/mover";
import { stagger } from "./engine/stagger";
import { makeLegend, markLegend } from "./legend";
import { paint } from "./render/draw";
import type { Scene, Timing } from "./scene";

const SVG = "http://www.w3.org/2000/svg";

// The stagger of the build: rows start one after the other, together over at most this share of the move.
const SPREAD = 0.6;
const STEP = 0.08;

/** How long a move takes: `--tablechart-animation-element-duration` at `--tablechart-animation-speed`. */
const moveTime = (figure: HTMLElement): number => {
	const style = getComputedStyle(figure);
	const speed = Number.parseFloat(style.getPropertyValue("--tablechart-animation-speed")) || 1;
	const time = style.getPropertyValue("--tablechart-animation-element-duration").trim();
	const value = Number.parseFloat(time);
	return (Number.isFinite(value) ? (time.endsWith("ms") ? value : value * 1000) : 600) / speed;
};

const still = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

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
	figure.style.setProperty("--tf-count", String(data.series.length));

	const ask = (empty = false): Ask => ({
		off,
		empty,
		stacked: figure.hasAttribute("data-chart-stack"),
		smooth: figure.getAttribute("data-chart-shape") === "smooth",
		floats: kind === "line" && !figure.hasAttribute("data-chart-stack"),
		width: plot.clientWidth,
	});

	const sceneOf = (empty = false): Scene =>
		kind === "line" || kind === "area" ? lineScene(data, ask(empty), layer, kind === "area") : barScene(data, ask(empty), layer, kind === "bar");

	const move = mover((scene) => paint({ svg, layer }, scene));
	const timing = (): Timing | null => (still() ? null : { duration: moveTime(figure) });

	// The scene a build goes to: with columns and bars one row after the other.
	const built = (): Scene => (staggered ? stagger(sceneOf(), Math.min(STEP, SPREAD / data.names.length)) : sceneOf());

	const toggle = (series: number) => {
		if (off.has(series)) off.delete(series);
		else if (data.series.length - off.size > 1) off.add(series);
		if (legend) markLegend(legend, off);
		move.go(sceneOf(), null, timing());
	};

	const legend = data.series.length > 1 ? makeLegend(data.series.map((one) => one.name), toggle) : null;
	figure.querySelector(":scope > table")?.before(plot);
	if (legend) plot.after(legend);

	// Waiting in the empty scene; the build moves from there, as a toggle does from the scene before it.
	let waiting = true;
	move.go(sceneOf(true));

	// It builds once it is in view; a move that goes out of view, or that is printed, is at its end at once.
	const view = new IntersectionObserver((entries) => {
		const seen = entries.some((entry) => entry.isIntersecting);
		if (!seen) move.finish();
		if (!seen || !waiting) return;
		waiting = false;
		move.go(built(), null, timing());
	}, { threshold: 0.3 });

	view.observe(figure);
	window.addEventListener("beforeprint", move.finish);

	// From the empty scene again, as the first build.
	replays.set(figure, () => {
		waiting = false;
		move.go(built(), sceneOf(true), timing());
	});

	// A new width is a new layout, there at once.
	let width = plot.clientWidth;

	new ResizeObserver(() => {
		if (plot.clientWidth === width) return;
		width = plot.clientWidth;
		move.go(sceneOf(waiting));
	}).observe(plot);
};

/** Builds the charts in `root` again, or `root` itself if it is a chart. */
export const replayFactory = (root: ParentNode = document): void => {
	const figures = root instanceof HTMLElement && replays.has(root) ? [root] : Array.from(root.querySelectorAll<HTMLElement>("figure[data-factory]"));
	for (const figure of figures) replays.get(figure)?.();
};

/** Every figure with `data-factory` in `root`. */
export const initFactory = (root: ParentNode = document): void => {
	for (const figure of root.querySelectorAll<HTMLElement>("figure[data-factory]")) factory(figure);
};
