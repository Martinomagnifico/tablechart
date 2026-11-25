import "../../style/tablechart.scss";

import { type Config, defaultConfig, LIBRARY_NAME, PRINTING_CLASS, SHOWN_CLASS } from "../config";
import { build, relabel, unbuild } from "../build/build";
import { layout } from "../layout/layout";
import { animated } from "../shared/settings";
import { putMasksOn, setShown } from "./shown";
import { inkInside, inkLabels, inkNames, measureSurface, paintOf } from "../colour/colour";
import { applyPatterns } from "../patterns/hook";
import { edgeBars, refreshEdges } from "../colour/edges";
import { coverBars } from "../layout/reference-covers";
import { checkAlike } from "../colour/alike";
import { checkContrast, checkTextContrast } from "../colour/contrast";
import { debug } from "../shared/debug";
import { assignKeys } from "../build/read-table";
import { adoptTables, readMarkdownRows } from "../build/sources";
import { loadSources } from "../build/source";
import { stepTo } from "./steps";
import { releaseTooltip } from "./tooltip";
import { listenToLegend, seriesOff, toggleGroup, toggleSeries } from "./toggle";
import type { ChartState } from "../types";

// ---------------------------------------------------------------------------------------------------------------------------------

export interface TablechartChart {
	figure: HTMLElement;

	/** Lays the chart out again, for example after a script has changed its text. */
	refresh(): void;

	/** Stops watching scroll, size and language. The chart stays as it is. */
	destroy(): void;

	/** On a chart that steps (`data-fragment`): shows one step more. */
	next(): void;

	/** On a chart that steps: shows one step less. */
	previous(): void;

	/** On a chart that steps: shows the chart up to `step`, from 0 to `steps`. */
	stepTo(step: number): void;

	/** Builds the chart again, with its animation. A chart with steps goes back to its first step. */
	replay(): void;

	/** Takes the chart back to its start, to build when it scrolls into view. */
	reset(): void;

	/** How many steps are shown. */
	readonly step: number;

	/** How many steps the chart has; 0 for a chart that does not step. */
	readonly steps: number;
}

export interface TablechartInstance {
	charts: TablechartChart[];

	/** Renders every chart again, for example after a script has changed its text. */
	refresh(): void;

	/** Stops watching scroll, size and language. The charts stay as they are. */
	destroy(): void;
}

declare global {
	interface HTMLElement {
		tablechart?: TablechartChart;
	}
}

// ---------------------------------------------------------------------------------------------------------------------------------

const MADE = "data-chart-made";
const READY = "data-tablechart-ready";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** How far an animated parent is in before the chart builds: the figure's `data-chart-entrance`, or else the option. */
export const entranceOf = (figure: HTMLElement, config: Config): number => {
	const own = Number.parseFloat(figure.dataset.chartEntrance ?? "");
	const share = Number.isFinite(own) ? own : config.entrance;
	return Math.min(Math.max(share, 0), 1);
};

/** Resolves when an animation around the chart is far enough in, by default halfway, so it builds in a panel that can already be seen. */
const entrance = async (figure: HTMLElement, share: number): Promise<void> => {
	if (reduced()) return;
	await new Promise(requestAnimationFrame);

	const animations: Animation[] = figure
		.getAnimations()
		.filter((animation) => animation instanceof CSSAnimation);

	for (
		let parent = figure.parentElement;
		parent && parent !== document.body;
		parent = parent.parentElement
	) {
		animations.push(...parent.getAnimations());
	}

	let left = 0;

	for (const animation of animations) {
		const timing = animation.effect?.getComputedTiming();
		const duration = Number(timing?.activeDuration ?? 0);
		if (!timing || !Number.isFinite(duration)) continue;
		const moment = Number(timing.delay ?? 0) + duration * share;
		left = Math.max(left, moment - Number(animation.currentTime ?? 0));
	}

	if (left > 0) await wait(left);
};

/** The element around the chart with an opacity of 0, which usually animates in later. */
const hiddenAround = (figure: HTMLElement): HTMLElement | null => {
	for (let element: HTMLElement | null = figure; element && element !== document.body; element = element.parentElement) {
		if (getComputedStyle(element).opacity === "0") return element;
	}

	return null;
};

/** Resolves when the element starts an animation or transition, or becomes visible without one. */
const startOf = (element: HTMLElement): Promise<void> =>
	new Promise((resolve) => {
		const events = ["animationstart", "transitionrun"];

		const done = () => {
			for (const name of events) document.removeEventListener(name, started, true);
			changes.disconnect();
			resolve();
		};

		const started = (event: Event) => {
			if (event.target instanceof Node && event.target.contains(element)) done();
		};

		const changes = new MutationObserver(() => {
			if (getComputedStyle(element).opacity !== "0") done();
		});

		for (const name of events) document.addEventListener(name, started, true);
		changes.observe(element, { attributes: true, attributeFilter: ["class", "style"] });
	});

// ---------------------------------------------------------------------------------------------------------------------------------

const speakers = new Set<{ relabel(): void; refresh(): void }>();
let language: MutationObserver | null = null;

const listen = (chart: { relabel(): void; refresh(): void }): void => {
	speakers.add(chart);
	if (language) return;

	// A language change reformats the numbers, then renders the charts again after a translation script has run.
	language = new MutationObserver(() => {
		for (const one of speakers) one.relabel();

		requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				for (const one of speakers) one.refresh();
			})
		);
	});

	language.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
};

const unlisten = (chart: { relabel(): void; refresh(): void }): void => {
	speakers.delete(chart);
	if (speakers.size || !language) return;
	language.disconnect();
	language = null;
};

// `--tablechart-type` switches a column chart to a bar chart and back, for example in a container query.
const SWITCHABLE = ["column", "bar"];

const kindFor = (figure: HTMLElement): string | null => {
	const own = figure.getAttribute("data-chart") || "column";
	if (!SWITCHABLE.includes(own)) return null;
	const asked = getComputedStyle(figure).getPropertyValue("--tablechart-type").trim();
	return SWITCHABLE.includes(asked) ? asked : own;
};

// ---------------------------------------------------------------------------------------------------------------------------------

const watch = (first: ChartState, config: Config): TablechartChart => {
	let state = first;
	let kind = kindFor(state.figure);

	// The width it was last rendered at; null until it is rendered.
	let placed: number | null = null;

	// The contrast is checked once per chart, also when it is rendered again from scratch.
	let checked = false;
	let inView = false;
	let waiting = false;
	let forPaper = false;

	// The series turned off in a legend with toggles, by their place in the table; a chart built again keeps them off.
	let off = new Set<number>();
	let groupsOff: ReadonlySet<string> = new Set();

	// A chart built again for a toggle is shown at once, without its build.
	let keepShown = false;

	// A chart that builds once has no more use for the scroll.
	const done = (): void => {
		if (!config.replay) scroll.unobserve(state.figure);
	};

	const show = async (): Promise<void> => {
		// Without animation a chart is shown as soon as it is rendered, in view or not.
		if (!animated(state.figure, config)) {
			setShown(state, true);
			return done();
		}

		const shown = state.figure.classList.contains("is-shown");

		if (inView && placed !== null && !shown && !waiting) {
			waiting = true;
			const hidden = reduced() ? null : hiddenAround(state.figure);
			if (hidden) await startOf(hidden);
			await entrance(state.figure, entranceOf(state.figure, config));
			waiting = false;
			if (inView || !config.replay) setShown(state, true);
			done();
		} else if (!inView && config.replay && shown) {
			setShown(state, false);
		}
	};

	const switchKind = (): void => {
		const wanted = kindFor(state.figure);
		if (!wanted || wanted === kind) return;
		const next = debug.timed("Building", state.figure, () => build(state.figure, config, wanted, off, groupsOff));
		if (!next) return;
		unbuild(state);
		stepTo(next, state.step, true);
		state = next;
		kind = wanted;
		placed = null;
	};

	const place = (): void => {
		switchKind();
		const width = state.plot.clientWidth;
		if (!width || width === placed) return;

		// New marks of a chart that steps start at their step, without moving there from fully shown.
		const settling = !!state.plan && state.figure.classList.contains(SHOWN_CLASS);
		state.figure.toggleAttribute("data-settling", settling);
		const done = debug.timed("Drawing", state.figure, () => layout(state, config));

		if (settling) {
			void state.figure.getBoundingClientRect();
			state.figure.removeAttribute("data-settling");
		}

		if (!done) return;

		if (!checked) {
			checked = true;
			// The warnings in the console, unless `checks` turns them off.
			const off = (state.figure.getAttribute("data-checks") ?? "").split(" ");

			if (!off.includes("contrast")) {
				checkContrast(state.figure);
				checkTextContrast(state.figure);
			}

			// Whether colours look too much alike is advice, not a measure of WCAG: only while working on a page.
			if (debug.enabled && !off.includes("similarcolours")) checkAlike(state.figure);
		}

		placed = width;
		if (keepShown) setShown(state, true, true);
		keepShown = false;
		void show();
	};

	// Rendered before the frame is painted, so a chart at a new width is never shown scaled. The layout changes the height of the
	// figure, so it is watched again from the next frame: that is not a new resize, and no "ResizeObserver loop" error comes.
	let destroyed = false;

	const resizer = new ResizeObserver(() => {
		place();
		resizer.unobserve(state.figure);
		requestAnimationFrame(() => destroyed || resizer.observe(state.figure));
	});

	const scroll = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				inView = entry.isIntersecting;
				void show();
			}
		},
		{ threshold: config.threshold }
	);

	// Safari prints a chart that is still building as it is at that moment, so on paper every chart jumps to its end.
	const print = () => {
		state.figure.classList.add(PRINTING_CLASS);
		setShown(state, true);
		putMasksOn(state.svg);
		void state.figure.offsetWidth;
		paperRoles(state, true);

		// On paper the drawing shrinks and its text does not, so a chart from a wide window is rendered again for the paper, about 700px wide.
		const root = document.documentElement;
		const width = root.style.width;
		root.style.width = "700px";
		forPaper = placed !== null && state.plot.clientWidth < placed * 0.9;
		if (forPaper) layout(state, config);
		root.style.width = width;
	};

	const printed = () => {
		state.figure.classList.remove(PRINTING_CLASS);
		paperRoles(state, false);
		if (forPaper) layout(state, config);
		forPaper = false;
	};

	const refresh = () => {
		placed = null;
		place();
	};

	const speaker = { relabel: () => relabel(state, config), refresh };

	// The chart after a toggle; the marks that stay then move to their new place, unless the chart has no animation.
	const rebuilt = (next: ChartState, shown: boolean): void => {
		state = next;
		off = seriesOff(next);
		groupsOff = next.groupsOff ?? new Set();
		placed = null;
		keepShown = shown;
		place();

		// A layout can change the width of the plot, such as for the numbers of an axis: rendered again before anything moves.
		for (let tries = 0; tries < 2 && state.plot.clientWidth !== placed; tries++) {
			placed = null;
			place();
		}
	};

	const stopPresses = listenToLegend(
		state.figure,
		(series) => toggleSeries(state, config, series, rebuilt, kind),
		(group) => toggleGroup(state, config, group, rebuilt, kind)
	);

	// Before the first layout, so a chart that starts narrow is the right kind straight away.
	switchKind();

	place();
	resizer.observe(state.figure);
	scroll.observe(state.figure);
	window.addEventListener("beforeprint", print);
	window.addEventListener("afterprint", printed);
	listen(speaker);

	const chart: TablechartChart = {
		figure: state.figure,
		refresh,
		next: () => stepTo(state, state.step + 1),
		previous: () => stepTo(state, state.step - 1),
		stepTo: (step) => stepTo(state, step),
		replay() {
			if (state.plan) return stepTo(state, 0);
			if (!animated(state.figure, config)) return;
			setShown(state, false, true);

			// After the frame that ends the jump back, so the build runs with its transitions.
			requestAnimationFrame(() => destroyed || setShown(state, true));
		},
		reset() {
			if (state.plan || !animated(state.figure, config)) return;
			inView = false;
			setShown(state, false, true);
			scroll.observe(state.figure);
		},
		get step() {
			return state.step;
		},
		get steps() {
			return state.plan?.count ?? 0;
		},
		destroy() {
			destroyed = true;
			resizer.disconnect();
			scroll.disconnect();
			window.removeEventListener("beforeprint", print);
			window.removeEventListener("afterprint", printed);
			unlisten(speaker);
			stopPresses();
			releaseTooltip(state);
			if (state.figure.tablechart === chart) delete state.figure.tablechart;
		},
	};

	state.figure.tablechart = chart;
	return chart;
};

// ---------------------------------------------------------------------------------------------------------------------------------

// Once per page: a chart works in any element, but only a figure with a figcaption gives it a title for screen readers.
let warnedFigure = false;

const warnNotFigure = (figures: HTMLElement[]): void => {
	const other = figures.find((figure) => figure.tagName !== "FIGURE");
	if (warnedFigure || !other) return;
	warnedFigure = true;

	console.warn(
		`[${LIBRARY_NAME}] A chart is a <${other.tagName.toLowerCase()}>. Use a <figure> with a <figcaption>, so the chart has a title, also for screen readers.`,
		other
	);
};

/** Turns elements into figures with a table and translation keys, all at once, so duplicate keys are found. */
export const prepare = async (found: HTMLElement[], config: Config): Promise<HTMLElement[]> => {
	// A header with `data-chart="line"` is a series in a chart, not a chart.
	const adopted = adoptTables(found.filter((element) => !element.hasAttribute(MADE) && element.tagName !== "TH"));
	warnNotFigure(adopted);

	// So the room it keeps until it is rendered is as high as it will be.
	for (const figure of adopted) {
		const aspect = Number.parseFloat(figure.getAttribute("data-chart-aspect") ?? "");
		if (aspect > 0) figure.style.setProperty("--_room", String(aspect));
	}

	// A figure whose data could not load has a message instead of a chart.
	const failed = await loadSources(adopted, config);
	const figures = adopted.filter((figure) => !failed.has(figure));
	readMarkdownRows(figures);
	assignKeys(figures, config.langattribute);

	// The table is complete now, also one from a file, so a summary can read it.
	for (const figure of figures) figure.dispatchEvent(new CustomEvent("tablechart:table", { bubbles: true }));
	return figures;
};

// In a tagged PDF, a named figure is one picture and its name replaces all in it, also a summary or table. On paper, only the drawing is the picture.
const paperRoles = ({ figure, plot, svg }: ChartState, on: boolean): void => {
	const name = ["aria-labelledby", "aria-label"].find((attribute) => figure.hasAttribute(attribute));
	if (figure.tagName !== "FIGURE" || !name || (figure.hasAttribute("role") && figure.getAttribute("role") !== "group")) return;

	if (on) {
		figure.setAttribute("role", "group");
		plot.removeAttribute("aria-hidden");
		svg.setAttribute("role", "img");
		svg.setAttribute(name, figure.getAttribute(name) ?? "");
	} else {
		figure.removeAttribute("role");
		plot.setAttribute("aria-hidden", "true");
		svg.setAttribute("role", "presentation");
		svg.removeAttribute(name);
	}
};

const make = (figure: HTMLElement, config: Config): TablechartChart | null => {
	const state = debug.timed("Building", figure, () => build(figure, config));
	if (!state) return null;
	figure.setAttribute(MADE, "");
	followScheme();
	return watch(state, config);
};

// ---------------------------------------------------------------------------------------------------------------------------------

// A switch between light and dark changes the colours, not the sizes: the background is measured again, and the numbers inside bars follow.
// A site can also switch with a class or an attribute on `html` or `body`, or with a class on an element around the charts, such as a
// slide deck that gives its charts other colours on a dark slide. Those are followed too, also when the colours fade to the new ones.
let following = false;
const looks = new WeakMap<HTMLElement, string>();

// The colours a chart depends on: its text and the paint of its first marks. The background is measured on its own.
const lookOf = (figure: HTMLElement): string =>
	[getComputedStyle(figure).color, ...[...figure.querySelectorAll(".tablechart-bar, .tablechart-piece, .tablechart-slice")].slice(0, 8).map(paintOf)].join();

const followScheme = (): void => {
	if (following || typeof matchMedia !== "function") return;
	following = true;
	let waiting = false;

	const recolour = () => {
		waiting = false;

		for (const figure of document.querySelectorAll<HTMLElement>(`[${MADE}]`)) {
			const look = lookOf(figure);
			const changed = measureSurface(figure) || looks.get(figure) !== look;
			looks.set(figure, look);

			if (changed) {
				applyPatterns(figure);
				inkInside(figure);
				inkLabels(figure);
				inkNames(figure);
				edgeBars(figure);
				coverBars(figure);
			}
		}
	};

	// Once per frame, after the change.
	const later = () => {
		if (waiting) return;
		waiting = true;
		requestAnimationFrame(recolour);
	};

	// An element around a chart, but not a chart itself, which changes its own classes all the time.
	const around = (node: Node): boolean =>
		node === document.documentElement || node === document.body || (node instanceof Element && !node.closest(`[${MADE}]`) && !!node.querySelector(`[${MADE}]`));

	matchMedia("(prefers-color-scheme: dark)").addEventListener("change", later);

	const watch = new MutationObserver((records) => {
		if (records.some((record) => around(record.target))) later();
	});

	for (const root of [document.documentElement, document.body]) watch.observe(root, { attributes: true });
	watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"], subtree: true });

	document.addEventListener("transitionend", (event) => {
		if (event.target instanceof Node && around(event.target)) later();
	});

	// A page that scales its charts on a resize, such as a slide deck going fullscreen: their edges go on whole pixels again.
	let resizing = false;

	window.addEventListener("resize", () => {
		if (resizing) return;
		resizing = true;

		requestAnimationFrame(() => {
			resizing = false;
			for (const figure of document.querySelectorAll<HTMLElement>(`[${MADE}]`)) refreshEdges(figure);
		});
	});
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Makes a chart of one figure; returns the existing chart if there is one, or null without data. */
export const create = async (
	element: HTMLElement,
	options: Partial<Config> = {}
): Promise<TablechartChart | null> => {
	if (element.tablechart) return element.tablechart;
	const config: Config = { ...defaultConfig, ...options };
	if (config.debug) debug.enabled = true;
	const [figure] = await prepare([element], config);
	return figure ? make(figure, config) : null;
};

/** Makes a chart of every figure in `root` that matches the selector, skipping existing charts. */
let starting = 0;

export const init = async (
	options: Partial<Config> = {},
	root: ParentNode = document
): Promise<TablechartInstance> => {
	const config: Config = { ...defaultConfig, ...options };
	if (config.debug) debug.enabled = true;

	starting += 1;
	document.documentElement.removeAttribute(READY);
	const figures = await prepare(Array.from(root.querySelectorAll<HTMLElement>(config.selector)), config);

	const charts = figures
		.map((figure) => make(figure, config))
		.filter((chart): chart is TablechartChart => chart !== null);

	debug.log(`Made ${charts.length} chart(s).`);
	starting -= 1;

	// For a script that prints the page, such as to a PDF: every chart of every `init` is there.
	if (!starting) {
		document.documentElement.setAttribute(READY, "");
		document.dispatchEvent(new CustomEvent("tablechart:ready"));
	}

	return {
		charts,
		refresh: () => {
			for (const chart of charts) chart.refresh();
		},
		destroy: () => {
			for (const chart of charts) chart.destroy();
		},
	};
};

export { LIBRARY_NAME };
