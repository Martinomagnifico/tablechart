// One chart: a scene for every state, and one driver that moves between them, for the build, a toggle and a resize alike.
import { addBuiltInTypes } from "./types/built-in";
import { type ChartType, goesAcross, typeOf } from "./types/registry";
import type { Ask, Data } from "./data";
import { readData } from "./source/read-data";
import { slicesOf } from "./readers/slices";
import { kindsOf } from "./readers/kinds";
import { writeTotal } from "./readers/total-row";
import { type Mover, mover } from "./engine/mover";
import { stagger, staggerSeries } from "./engine/stagger";
import { buildStart, resizeStart, stepStart } from "./engine/starts";
import { notesLast } from "./engine/notes-last";
import { sweepOf } from "./engine/sweep";
import { ringSweep, trackLast } from "./engine/ring-sweep";
import { waterfallBuild } from "./engine/waterfall-build";
import { barSweep } from "./engine/bar-sweep";
import { makeLegend, markLegend, renameLegend } from "./legend";
import { followTexts } from "./translation";
import { legendOf, samplesOf } from "./legend-of";
import { lineSeriesOf, withLooks } from "./mixed";
import { insidePlacer, type Placer } from "./legend-inside";
import { paint } from "./render/draw";
import { highlightOf, markMuted, mutedBy } from "./highlight";
import { readScale } from "./scale/axis";
import { animated, buildsAnimated, motionOf, printWidthOf, shapeOf, turnedOn } from "./shared/settings";
import { ceilingOf } from "./shared/ceiling";
import { entered } from "./entrance";
import { builds } from "./sequence";
import { fitAround, fitWith } from "./fit-box";
import { BUILT_CLASS, type Config, defaultConfig, SHOWN_CLASS } from "./config";
import type { TablechartChart } from "./chart-api";
import { adjusts, measureSurface } from "./colour/colour";
import { onScheme } from "./colours";
import { referencesOf, setValuesOf } from "./annotations/specs";
import { changesOf } from "./annotations/change-specs";
import { withChanges } from "./annotations/changes";
import { breakGapOf, breakOf } from "./annotations/break-specs";
import { withBreaks } from "./annotations/breaks";
import { withReferences } from "./annotations/references";
import { notesOf } from "./annotations/note-specs";
import { noteRoomOf, withNotes } from "./annotations/notes";
import { referenceSide } from "./annotations/side";
import { type Colours, markLegendBorders, measureColours, sameColours } from "./chart-colours";
import { counterOf } from "./measure";
import { cropLineOf, fillCropLine } from "./crop-line";
import { axisOf, labelsOf, rightSeriesOf, still, tooltipOf, valueAlignOf } from "./chart-settings";
import type { Pointing } from "./interaction/attach";
import { attachTooltip } from "./interaction/pointing";
import { releaseTip } from "./interaction/tip";
import { startChecks } from "./checks/run";
import { markAutocontrast } from "./checks/switches";
import { snapOf } from "./snap";
import { paintPatterns, paperPatterns, patternId, patternsOf } from "./patterns";
import { withGridHalos } from "./grid-halos";
import { cssSettingsOf, PLAIN_CSS } from "./css-settings";
import { isPolar, polarTypeOf } from "./charts/polar";
import { type Scene, type Timing, withRowClasses } from "./scene";
import { risingTime, settingsOf, staggeredTime, sweepTime } from "./timing";
import { type Stepper, stepperOf } from "./steps/stepper";
import { stepForward } from "./steps/move";
import { chartOf } from "./steps/api";
import { nameChart, paperRoles } from "./readers/names";
import { leavesOut, showTable } from "./readers/table";
import { bodyRowCount, tableOf } from "./shared/table";
import { attachMenu } from "./menu/menu";
import { pickOf } from "./values/pick";
import { hiddenRows, withGroups } from "./row-groups";
import { agreedFor, join, leave, lineUp, type Needs, tellOthers } from "./group/members";
import { watch } from "./watch";

const SVG = "http://www.w3.org/2000/svg";

// Above this many marks that can be seen, a chart is there at once: moving them all would make the frames slow.
const MOST_MOVING = 3000;

const shownCount = (scene: Scene): number => scene.marks.filter((mark) => mark.opacity > 0).length;

// A call, not an import for its side effects, which a bundler leaves out.
addBuiltInTypes();

/** The kind a chart is now: a column chart is a bar chart with `--tablechart-type: bar`, and the other way round. */
const kindAsked = (figure: HTMLElement, kind: string): string => {
	const asked = getComputedStyle(figure).getPropertyValue("--tablechart-type").trim();
	return (kind === "column" || kind === "bar") && (asked === "column" || asked === "bar") ? asked : kind;
};

/** The type of the chart now: in a circle with `data-chart-polar` or the `polar` option, if the type can be. */
const typeNow = (figure: HTMLElement, kind: string, config: Config): ChartType | undefined => {
	const asked = typeOf(kindAsked(figure, kind));
	return asked && turnedOn(figure, "data-chart-polar", config.polar) ? (polarTypeOf(asked, kind) ?? asked) : asked;
};

/** Reference lines, trend arrows, a break and notes: none on a polar chart, which has no straight value axis for them. */
const annotationsOf = (figure: HTMLElement, polar: boolean) => {
	const found = { references: referencesOf(figure), changes: changesOf(figure), breakSpec: breakOf(figure), notes: notesOf(figure) };
	if (!polar) return found;
	if (found.references.length || found.changes.length || found.breakSpec || found.notes.length) console.warn("[Tablechart] A polar chart has no reference lines, trend arrows, breaks or notes.", figure);
	return { references: [], changes: [], breakSpec: null, notes: [] };
};

/** The data of the table; on a donut or pie, its rows as slices; on a waterfall, a series per kind of column. */
const readTableOf = (figure: HTMLElement, type: ChartType, config: Config): Data => {
	const data = readData(figure, config.langattribute);
	if (type.read) return type.read(figure, data);
	if (type.kinds) return kindsOf(figure, data, config.langattribute);
	return type.slices ? slicesOf(figure, data, config.langattribute) : data;
};

// The kinds of columns of a waterfall, in the messages of the checks.
const KIND_NAMES = ["rising steps", "falling steps", "totals"];

const pageWidth = (): number => document.documentElement.getBoundingClientRect().width;

// The width of the paper a chart is rendered for, in pixels.
const PAPER = 700;

const sameNumbers = (first: (number | null)[][], second: (number | null)[][]): boolean =>
	first.length === second.length && first.every((row, series) => row.length === second[series].length && row.every((value, index) => value === second[series][index]));

const numbersOf = ({ values, points }: Pick<Data, "values" | "points">): (number | null)[][] =>
	points ? [...values, points.x, points.y, ...(points.size ? [points.size] : [])] : values;

// ---------------------------------------------------------------------------------------------------------------------------------

// Above this many rows, the clipped table skips screen layout via `content-visibility: auto` so huge datasets stay fast.
const HUGE_TABLE = 500;

export const makeChart = (figure: HTMLElement, config: Config = defaultConfig): TablechartChart | null => {
	// Before any `getComputedStyle`, so the browser does not lay out thousands of hidden rows.
	figure.toggleAttribute("data-huge", bodyRowCount(tableOf(figure)) > HUGE_TABLE);

	// For the summary, which reads the categories of a polar chart as without an order.
	const typeAsked = typeNow(figure, figure.getAttribute("data-chart") || "column", config);
	figure.toggleAttribute("data-polar", !!typeAsked && isPolar(typeAsked));
	// Its table is ready, so a summary can read it, also if there is no chart of its type.
	figure.dispatchEvent(new CustomEvent("tablechart:table", { bubbles: true }));
	nameChart(figure);
	markAutocontrast(figure, config);
	const kind = figure.getAttribute("data-chart") || "column";
	const named = typeOf(kind);

	if (!named) {
		console.warn(`[Tablechart] Unknown chart type "${kind}" in data-chart.`, figure);
		return null;
	}

	let type: ChartType = typeNow(figure, kind, config) ?? named;

	// Columns and bars build one row after the other; lines and areas sweep in, or rise with all their values at once.
	const staggered = type.build === "rows";
	// Lines and areas rise as a whole with `data-chart-animate="grow"`, at the build and at each step; else they sweep in from the left.
	const motion = motionOf(figure, config);
	const grows = !staggered && motion === "grow";
	// A round line or area that gets a whole series at a step grows it from the middle, unless it sweeps.
	const roundLines = isPolar(type) && !!type.lines && motion !== "sweep";
	const boxes = !!type.boxes;

	// Lines, also over columns, have the look of each line from the headers or `data-chart-lines`.
	const table = readTableOf(figure, type, config);
	const lines = lineSeriesOf(table, type, kind);
	// With a column with `data-group`, the groups are the series.
	const grouping = withGroups(figure, withLooks(figure, table, type, lines, config), type, kind, figure.hasAttribute("data-chart-stack"));
	const data = grouping.data;
	// The kinds of a waterfall are groups too: one column per row, and the steps count its rows.
	const groups = grouping.groups ?? (data.waterfall ? data.series.length : null);
	const off = new Set<number>();
	const shape = shapeOf(figure, config);

	// Reference lines, read once; the scale reaches the values that are set.
	const { references, changes, breakSpec, notes } = annotationsOf(figure, isPolar(type));
	const reach = setValuesOf(references, data.points ? true : undefined);
	const reachX = data.points ? setValuesOf(references, false) : undefined;
	if (breakSpec && (breakSpec.from !== null || breakSpec.to !== null) && !type.boxes) console.warn("[tablechart] This kind of chart cannot break its scale.");

	// The room a trend arrow or a bracket took at the last layout, which the start of a build keeps, so its scale does not jump.
	let changeRoom = 0;
	let pick = pickOf(figure, config);

	const plot = document.createElement("div");
	plot.className = "tablechart-plot";
	const svg = document.createElementNS(SVG, "svg");
	const layer = document.createElement("div");
	layer.className = "tablechart-values";
	plot.append(svg, layer);
	const cropLine = type.minBand ? cropLineOf(figure, kind, config) : null;
	// Screen readers read the table, so the drawing and its texts do not repeat its numbers; a legend inside the plot stays.
	svg.setAttribute("aria-hidden", "true");
	layer.setAttribute("aria-hidden", "true");
	svg.setAttribute("role", "presentation");
	showTable(figure, table, config);
	const stopMenu = attachMenu(figure, config);
	figure.style.setProperty("--_series-count", String(data.series.length));

	// `data-chart-aspect`: the height as a share of the width.
	const aspect = Number.parseFloat(figure.dataset.chartAspect ?? "");
	if (aspect > 0) figure.style.setProperty("--_room", String(aspect));
	const groupSeries = groups === null ? undefined : data.series;
	let highlighted = highlightOf(figure, config, groupSeries);
	let muted = mutedBy(highlighted, off, data.series.length);
	markMuted(figure, muted, data.series.length);
	measureSurface(figure);

	// With an end colour, the series take steps from the start colour to it, as in the published library.
	const endColour = type.slices ? "--tablechart-slice-color-end" : "--tablechart-series-color-end";
	figure.toggleAttribute("data-series-range", !!getComputedStyle(figure).getPropertyValue(endColour).trim());

	// A chart with series on two value axes is not stacked, and its scales reach zero.
	const right = rightSeriesOf(data, type);
	const stacked = (!!type.stacked || figure.hasAttribute("data-chart-stack")) && !right.size;
	// Columns or bars side by side get `--tablechart-value-group-size` for their numbers, measured and shown.
	plot.toggleAttribute("data-side-by-side", boxes && !stacked && !data.grouped && !data.waterfall && data.series.length - lines.size > 1);

	// Without a legend, lines and areas have their names at the ends of the lines, in a colour with enough contrast.
	const choice = legendOf(figure, data, type, right.size > 0, pick, config);
	const endNames = !!type.lines && data.series.length > 1 && !choice;
	const count = data.series.length;

	// Patterns from the separate import, on columns and bars: per series the id of its `<pattern>`.
	const patterns = patternsOf(figure, data, type, config);
	const patternIds = patterns?.map((pattern, series) => (pattern === "none" ? null : patternId(figure, series)));

	// Measured once the plot is in the page; a chart that steps (`data-fragment`), once its legend is made.
	let colours: Colours = { inks: [], plainInks: [], nameInks: [], covers: [], gridHalos: false };
	let stepper: Stepper | null = null;

	// What its group agrees on, and what that was for the last scene.
	let agreed: Ask["agreed"];
	let agreedOn = "";

	// The height of the plot that was last made, for fitting in a box.
	let lastPlot = 0;

	// `--tablechart-print-width`, until the width on paper is known.
	let printWidth: number | null = null;
	let screenWidth = 0;
	const plotWidth = (): number => printWidth ?? plot.clientWidth;

	// The steps count the columns of the table, and a chart with groups has one.
	const waitingCells = (): Ask["waiting"] => {
		const waits = stepper?.waiting();
		return waits && groups !== null ? (_series, row) => waits(0, row) : waits;
	};

	const ask = (empty = false): Ask => ({
		off,
		agreed,
		muted,
		grows: grows || roundLines,
		empty,
		hidden: groups === null ? undefined : hiddenRows(data, off),
		waiting: waitingCells(),
		namesInSequence: (figure.getAttribute("data-chart-names-entrance") ?? config.namesEntrance) === "in-sequence",
		stacked,
		smooth: shape === "smooth",
		flat: shape === "step",
		// Lines reach zero, as in the published library; a type such as candlesticks floats.
		floats: !!type.floats,
		ringFill: config.ringfill,
		toggles: !!choice?.toggles,
		right,
		width: plotWidth(),
		axis: axisOf(figure, config, type.axis),
		grid: turnedOn(figure, "data-chart-grid", config.grid),
		ticks: turnedOn(figure, "data-chart-ticks", config.ticks),
		inks: colours.inks,
		plainInks: colours.plainInks,
		overInks: colours.over,
		borders: colours.borders,
		patterns: patternIds,
		endNames,
		nameInks: colours.nameInks,
		halos: adjusts(figure, "texthalos"),
		lines,
		lineHalos: { line: adjusts(figure, "linehalos"), point: adjusts(figure, "markerhalos") },
		valueAlign: valueAlignOf(figure),
		labels: labelsOf(figure, config),
		pick,
		markers: tooltipOf(figure, config) === "point",
		scale: readScale(figure.dataset.chartScaleY ?? figure.dataset.chartScale) ?? undefined,
		scaleX: readScale(figure.dataset.chartScaleX) ?? undefined,
		names: figure.hasAttribute("data-chart-names") ? figure.getAttribute("data-chart-names") !== "false" : config.names,
		ordered: figure.hasAttribute("data-chart-ordered"),
		reach,
		reachX,
		cut: type.boxes && !right?.size && breakSpec ? { ...breakSpec, gap: breakGapOf(figure) } : undefined,
		snap: boxes ? snapOf(svg) : undefined,
		css: cssSettingsOf(figure),
		aspect: config.aspect,
		barFill: config.barfill,
	});

	// A legend inside the plot finds its corner at a build and a resize (`search`), and keeps it at a toggle.
	let placeLegend: Placer = (scene) => scene;

	// While series are off or wait for their step, a number keeps its place from the whole chart where it can, whatever came before.
	// The scene of the whole chart is kept for that, until the width changes or the chart is refreshed.
	let whole: { scene: Scene; width: number } | null = null;

	const isWhole = (): boolean => !off.size && (!stepper?.waiting() || stepper.step === stepper.count);

	const agree = (): boolean => {
		agreed = agreedFor(figure);
		const now = JSON.stringify(agreed ?? null);
		if (now === agreedOn) return false;
		agreedOn = now;
		whole = null;
		return true;
	};

	const wholeScene = (): Scene => {
		const width = plotWidth();
		if (whole?.width !== width) whole = { scene: type.scene(data, { ...ask(), off: new Set(), hidden: undefined, muted: mutedBy(highlighted, new Set(), count), waiting: undefined }, layer), width };
		return whole.scene;
	};

	// The keys of the shapes of the last layout: every other mark is an annotation, apart from copies in masks and the frame.
	let shapeKeys = new Set<string>();

	const shapesOf = (given: Ask): Scene => {
		const shapes = type.scene(data, given, layer);
		shapeKeys = new Set(shapes.marks.map((mark) => mark.key));
		return shapes;
	};

	const notesIn = (scene: Scene): Scene =>
		changes.length || references.length || notes.length || breakSpec ? { ...scene, marks: scene.marks.map((mark) => (shapeKeys.has(mark.key) || mark.into || mark.frame ? mark : { ...mark, note: true })) } : scene;

	// Trend arrows and brackets: the plot gets smaller until they fit above it, or after the bars.
	const withRoom = (base: Ask, built: (ask: Ask) => Scene): { scene: Scene; asked: Ask } => {
		let asked = { ...base, outerRoom: base.empty ? changeRoom : 0 };
		let placed = withChanges(built(asked), { specs: changes, data, ask: asked, layer });

		for (let tries = 0; !base.empty && placed.overflow > 0 && tries < 3; tries++) {
			asked = { ...asked, outerRoom: (asked.outerRoom ?? 0) + placed.overflow };
			placed = withChanges(built(asked), { specs: changes, data, ask: asked, layer });
		}

		// A group with one scale follows a new room, so its plots stay as high; after this layout, not inside it.
		if (!base.empty && changeRoom !== (asked.outerRoom ?? 0)) queueMicrotask(() => tellOthers(figure));
		if (!base.empty) changeRoom = asked.outerRoom ?? 0;
		return { scene: placed.scene, asked };
	};

	const sceneOf = (empty = false, search = false): Scene => {
		agree();
		figure.style.setProperty("--_counter", `${counterOf(layer, "tablechart-value").toFixed(4)}em`);
		const partly = !empty && !isWhole();
		const base = { ...ask(empty), whole: partly ? wholeScene() : null };
		// The side of the labels as with every series on, so a toggle does not move them, or the legend under them.
		const allOn = referenceSide(references, data, { ...base, off: new Set(), hidden: undefined }, layer, goesAcross(type));
		const now = referenceSide(references, data, base, layer, goesAcross(type));
		const side = allOn.side;
		const room = side === "beside" ? Math.max(allOn.room, now.room) : 0;
		const noted = notes.length && !goesAcross(type) ? { ...base, noteRoom: noteRoomOf(layer) } : base;
		const sided = room ? { ...noted, endRoom: Math.max(base.endRoom ?? 0, room) } : noted;
		const referred = (given: Ask) => withReferences(withBreaks(shapesOf(given), breakSpec, given), { specs: references, data, ask: given, layer, covered: colours.covers, side });
		const annotated = (given: Ask) => withNotes(referred(given), { specs: notes, ask: given, count: data.series.length, layer, covered: colours.covers.slice(references.length) });
		const built = (given: Ask) => (given.grid && given.halos && colours.gridHalos ? withGridHalos(annotated(given), layer) : annotated(given));
		const { scene, asked } = changes.length ? withRoom(sided, built) : { scene: built(sided), asked: sided };
		if (scene.needs?.plot) lastPlot = scene.needs.plot;
		else if (scene.plot) lastPlot = scene.plot.bottom - scene.plot.top;
		if (!empty && !partly) whole = { scene, width: asked.width };
		if (!empty) figure.toggleAttribute("data-left-out", (type.pointing?.leavesOut ? type.pointing.leavesOut(scene) : leavesOut(scene, data, asked)) || !!type.omits?.(scene));
		if (!empty && cropLine) fillCropLine(cropLine, data.names.length, scene.cropped ?? 0, config);
		return withRowClasses(placeLegend(notesIn(scene), search && !empty, asked.css ?? PLAIN_CSS), data.classes);
	};

	const canvas = { svg, layer };
	// A tooltip that waits for its row shows once a move has ended.
	let pointing: Pointing | null = null;
	// `is-shown` once the build starts and `is-built` once it has ended, as in the published library.
	// A chart that builds once no longer watches the scroll after that (the `replay` option).
	let rest = () => {};

	const markBuilt = () => {
		const built = figure.classList.contains(SHOWN_CLASS);
		figure.classList.toggle(BUILT_CLASS, built);
		if (built && !config.replay) rest();
	};

	// On paper, the patterns are vectors over the marks, drawn again after each paint.
	let onPaper = false;

	const painted = (scene: Scene) => {
		paint(canvas, scene);
		if (patterns && onPaper) paperPatterns(svg, true);
	};

	const moved = mover(painted, () => {
		pointing?.settled();
		markBuilt();
	});
	const move: Mover = {
		...moved,
		go: (target, from, moving) => {
			moved.go(target, from, moving);
			if (!moved.moving()) markBuilt();
		},
	};

	// The build that runs: when it began and when it ends, by `performance.now()`. Any other move ends it.
	let building: { began: number; ends: number } | null = null;

	const go: Mover["go"] = (target, from, moving) => {
		building = null;
		move.go(target, from, moving);
	};

	// A toggle or resize takes the element time, with the ease of a toggle; the build its own time and ease. Without animation, nothing moves.
	const timing = (target: Scene, build?: Timing): Timing | null =>
		still() || !animated(figure, config) || shownCount(target) > MOST_MOVING ? null : (build ?? { duration: settingsOf(figure).element });

	// A build goes to the chart with columns and bars one row after the other; no text moves. With `since`, the build that
	// runs goes on at its new size, on its own clock.
	const rebuild = (since?: number) => {
		const scene = sceneOf(false, true);
		checkText(scene);
		if (since === undefined) {
			building = null;
			fitAround(figure);
			figure.classList.remove(BUILT_CLASS);
		}

		// With `data-chart-animate="false"`, `"changes"`, or the `animate` option off, the chart is there whole at once.
		if (!buildsAnimated(figure, config)) return go(scene);

		const settings = settingsOf(figure);
		const rows = scene.marks.reduce((most, mark) => Math.max(most, mark.row + 1), 1);
		const start = buildStart(sceneOf(true), since === undefined ? move.shown() : null, scene);
		// A round chart grows by default; it only goes round the circle when asked to sweep.
		const round = !isPolar(type) ? null : motion === "sweep" ? "sweep" : "grow";

		// A donut or pie that sweeps goes round in one motion.
		if (type.slices && motion === "sweep") {
			const [swept, time] = ringSweep(scene, settings);
			const began = since ?? performance.now();
			const moving = timing(swept, { ...time, since: began });
			move.go(swept, start, moving);
			if (moving) building = { began, ends: began + time.duration * lastOf(swept) };
			return;
		}

		// A waterfall builds column by column, or sweeps in one motion.
		if (type.kinds) {
			const [built, time] = waterfallBuild(scene, settings, motion === "sweep", start);
			const began = since ?? performance.now();
			const moving = timing(built, { ...time, since: began });
			move.go(built, start, moving);
			if (moving) building = { began, ends: began + time.duration * lastOf(built) };
			return;
		}

		// Columns and bars that sweep grow from zero at one speed, all at once.
		const swept = !round && staggered && motion === "sweep" ? barSweep(scene, settings, rows) : null;
		if (swept) {
			const [from, target] = notesLast(start, swept[0], swept[1].ease);
			const began = since ?? performance.now();
			const moving = timing(target, { ...swept[1], since: began });
			move.go(target, from, moving);
			if (moving) building = { began, ends: began + swept[1].duration * lastOf(target) };
			return;
		}

		// Lines and areas sweep in from the left, or with `data-chart-animate="grow"` rise as a whole.
		const sweeps = !staggered && !grows;
		// A round chart that grows builds one series after the other, each with all its categories at once.
		const bySeries = round === "grow";
		const steps = bySeries ? data.series.length : rows;
		const time = sweeps ? sweepTime(settings, rows) : staggered ? staggeredTime(settings, steps) : risingTime(settings);
		const step = time.stagger / time.duration;
		const built = trackLast(bySeries ? staggerSeries(scene, step) : staggered ? stagger(scene, step) : scene);
		const [from, target] = sweeps ? notesLast(...sweepOf(start, scene, sweepTime(settings, rows)), settings.ease) : notesLast(start, built, settings.ease);
		const began = since ?? performance.now();
		const moving = timing(target, { duration: time.duration, ease: settings.ease, since: began });
		move.go(target, from, moving);
		if (moving) building = { began, ends: began + time.duration * lastOf(target) };
	};

	// A build that the chart after it in a `data-chart-sequence` may wait for.
	const buildInTurn = () => {
		rebuild();
		builds(figure, building ? building.ends - building.began : 0);
	};

	// A move lasts until its last mark has arrived.
	const lastOf = (scene: Scene): number => scene.marks.reduce((last, mark) => Math.max(last, (mark.delay ?? 0) + (mark.length ?? 1)), 1);

	// A new size while a build runs, such as from a box that the charts fit in, keeps the build going.
	const stillBuilding = (): boolean => {
		if (!building || performance.now() >= building.ends) return false;
		rebuild(building.began);
		return true;
	};

	const toggle = (series: number) => {
		if (off.has(series)) off.delete(series);
		else if ((groups ?? count) - off.size > 1) off.add(series);
		if (legend) markLegend(legend, off);
		if (type.slices) writeTotal(figure, data, off, config);
		highlight();
		const target = sceneOf();
		go(target, null, timing(target));
		tellOthers(figure);
	};

	if (type.slices) writeTotal(figure, data, off, config);
	const legendSeries = data.series.slice(0, groups ?? count);
	const more = figure.getAttribute("data-chart-legend") === "false" ? null : (type.legendMore?.(data) ?? null);
	const listed = choice || more ? { names: choice ? legendSeries.map((one) => one.name) : [], samples: choice?.samples.slice(0, groups ?? count) ?? [] } : null;
	const legend = listed && makeLegend({ ...listed, toggles: !!choice?.toggles, press: toggle, keys: legendSeries.map((one) => one.key), keyAttribute: data.keyAttribute });
	if (legend && more) legend.append(more);
	if (legend) legend.toggleAttribute("data-key", !!type.slices);
	figure.querySelector(":scope > table")?.before(plot);
	if (cropLine) plot.after(cropLine);

	// Columns and bars with too little contrast get borders, and the squares of the legend with them.
	colours = measureColours(figure, layer, svg, { count, classes: data.classes, boxes: boxes || !!type.slices, lines, endNames, references: [...references, ...notes].map((spec) => spec.classes) });
	const bordered = (series: number) => !patternIds?.[series] && !lines.has(series);
	markLegendBorders(legend || null, colours.borders, bordered);

	const checkText = startChecks(figure, layer, config, {
		names: type.kinds ? KIND_NAMES : data.series.map((one) => one.name),
		kinds: type.kinds,
		// A number of a slice is that of its row, which is a series of its own.
		rows: type.slices ? data.series.map((one) => one.name) : data.names,
		boxes: boxes || !!type.slices,
		shape: type.slices ? "slice" : type.boxes === "bar" ? "bar" : "column",
		lines,
		stacked,
		borders: colours.borders,
		patterns,
		patterned: data.series.map((_one, series) => !!patternIds?.[series]),
	});

	// After a switch between light and dark, the patterns and colours again; the marks move only if their colours changed.
	const recolour = (): boolean => {
		if (patterns) paintPatterns(figure, svg, layer, legend, patterns);
		const measured = measureColours(figure, layer, svg, { count, classes: data.classes, boxes: boxes || !!type.slices, lines, endNames, references: [...references, ...notes].map((spec) => spec.classes) });
		const same = sameColours(measured, colours);
		colours = measured;
		if (!same) markLegendBorders(legend || null, colours.borders, bordered);
		return !same;
	};

	// A build that runs goes on with the new colours, such as after a parent that showed was measured again.
	onScheme(figure, () => {
		if (recolour() && !stillBuilding()) go(sceneOf(waiting));
	});

	// The series that stand out, with what is off now: whether it changed which ones are fainter.
	const highlight = (): boolean => {
		const now = mutedBy(highlighted, off, count);
		if (now.size === muted.size && [...now].every((series) => muted.has(series))) return false;
		muted = now;
		markMuted(figure, muted, count);
		recolour();
		return true;
	};

	// Below the chart, at the top between the title and the plot, or inside the plot in a free corner.
	if (legend && choice?.place === "top") {
		legend.dataset.place = "top";
		plot.before(legend);
	} else if (legend) plot.after(legend);

	if (patterns) paintPatterns(figure, svg, layer, legend, patterns);

	if (legend && choice?.place === "inside") {
		placeLegend = insidePlacer(plot, legend, layer);
		sceneOf(false, true);
	}

	// Waiting in the empty scene; the build moves from there, as a toggle does from the scene before it. The legend waits with it.
	let waiting = true;
	const wait = (on: boolean) => {
		waiting = on;
		figure.toggleAttribute("data-waiting", on && buildsAnimated(figure, config));
		figure.classList.toggle(SHOWN_CLASS, !on);
		if (on) figure.classList.remove(BUILT_CLASS);
	};

	let entering = false;
	let seen = false;

	// A `show()` that waits for its turn; a `hide()` or a later `show()` calls it off.
	let showings = 0;
	// A `show()` that waits for its moment; another one meanwhile changes nothing.
	let asking = false;

	// Without a build animation a chart builds at once, in view or not; with it, it waits in the empty scene until it is in view.
	const atOnce = () => !buildsAnimated(figure, config);
	wait(!atOnce());
	if (waiting) go(sceneOf(true));

	// The rows of each group of a scatter chart: a group's values are in its own rows only.
	const rowsOfGroup = (series: number): number[] => data.names.flatMap((_name, row) => (data.values[series]?.[row] != null ? [row] : []));

	// A step forward brings its cells one after the other; a step back moves back as a toggle does.
	stepper =stepperOf(figure, config, legend || null, data.slices?.rows, data.points ? rowsOfGroup : null, (from) => {
		if (waiting || !stepper) return;
		const target = sceneOf();
		// A donut or pie also steps forward as a toggle, so each number moves round with its slice.
		if (stepper.step < from || type.slices) return go(target, null, timing(target));

		// The one step of a scatter chart is its build: the markers come from left to right.
		if (data.points) {
			const settings = settingsOf(figure);
			const time = staggeredTime(settings, target.marks.reduce((most, mark) => Math.max(most, mark.row + 1), 1));
			const built = stagger(target, time.stagger / time.duration);
			return go(built, stepStart(move.shown(), built, true), timing(built, { duration: time.duration, ease: settings.ease }));
		}

		const arriving = stepper.arriving(from);
		const cells = groups === null ? arriving : (_series: number, row: number) => arriving(0, row);
		const rises = grows || (roundLines && data.series.every((_one, series) => new Set(data.names.map((_name, row) => cells(series, row) !== null)).size === 1));
		const [timed, time] = stepForward(target, cells, data, staggered && !rises, rises, settingsOf(figure));
		go(timed, stepStart(move.shown(), timed, staggered || rises), timing(timed, time));
	});

	// Pointing at a row or tapping it shows its values: in a tooltip, or on a line or area chart in a crosshair.
	pointing = attachTooltip({
		figure,
		plot,
		layer,
		config,
		tooltip: tooltipOf(figure, config),
		data,
		move,
		lines: !!type.lines,
		slices: !!type.slices,
		across: () => goesAcross(type),
		off,
		stacked,
		waiting: waitingCells,
		keys: () => ({ layer, samples: samplesOf(figure, data, type, pick, config), borders: colours.borders, bordered, legend: legend || null }),
		inks: () => colours.plainInks,
		own: () => type.tooltip,
		ownRows: () => type.pointing,
		ownCross: () => type.crosshair,
		axis: () => axisOf(figure, config, type.axis),
	});

	// A chart scaled on the screen, such as a slide deck going fullscreen, puts its columns or bars on whole pixels again, at once.
	let scale = snapOf(svg)?.scale;

	// It builds once it is in view; a move that goes out of view, or that is printed, is at its end at once. On paper every step is shown.
	const watching = watch(figure, plot, {
		// It builds once an element around it that animates in is far enough in.
		inView: () => {
			seen = true;
			if (!waiting || entering) return;
			entering = true;

			// A parent that showed while the chart was out of view: it builds once it is in view again.
			void entered(figure, config).then(() => {
				entering = false;
				if (!waiting || !seen) return;
				wait(false);
				// The background can change between making and showing, such as on a slide after a dark one.
				measureSurface(figure);
				recolour();
				buildInTurn();
			});
		},
		outOfView: () => {
			seen = false;
			building = null;
			move.finish();
			if (!config.replay || waiting || atOnce()) return;
			stepper?.to(0);
			wait(true);
			go(sceneOf(true));
		},
		print: (on) => {
			stepper?.printing(on);
			paperRoles(figure, svg, on);

			// Also a chart that was not in view yet, which waits again after.
			printWidth = on ? printWidthOf(figure) : null;
			screenWidth = pageWidth();
			plot.style.maxWidth = on && !printWidth ? `${PAPER}px` : "";
			onPaper = on;
			if (patterns && !on) paperPatterns(svg, false);
			measureSurface(figure);
			recolour();
			go(sceneOf(waiting && !on));
		},
		// Measured again at once: the page can have other colours on paper, such as light ones in dark mode.
		paper: (on) => {
			onPaper = on;
			// Chrome gives the page its width on paper here; Safari keeps the width of the screen.
			if (!on || pageWidth() !== screenWidth) printWidth = null;
			if (patterns && !on) paperPatterns(svg, false);
			measureSurface(figure);
			const changed = recolour();
			if (!on) {
				if (changed) go(sceneOf(waiting));
				return;
			}
			plot.style.maxWidth = "";
			go(sceneOf(false));
		},
		// A new width is a new layout: every mark is at its new place at once, and only a text that comes or goes fades.
		resized: () => {
			// A column chart can be a bar chart on a narrow screen: `--tablechart-type: bar` in a container or media query.
			const asked = typeNow(figure, kind, config);
			if (asked && asked !== type) {
				type = asked;
				whole = null;
				needed = null;
			}

			if (stillBuilding()) return tellOthers(figure);
			const target = sceneOf(waiting, true);
			const moving = timing(target);
			go(target, resizeStart(move.shown(), target), moving && { ...moving, keepClock: true });
			tellOthers(figure);
			lineUp(figure);
			fitAround(figure);
		},
		scaled: () => {
			const now = snapOf(svg)?.scale;
			if (!boxes || !now || !scale || Math.abs(now / scale - 1) < 0.002) return;
			scale = now;
			if (!stillBuilding()) go(sceneOf(waiting));
		},
	}, config.threshold, config.watch);
	rest = watching.rest;
	if (figure.classList.contains(BUILT_CLASS) && !config.replay) rest();

	// From the empty scene again, as the first build, at the first step.
	const replay = () => {
		waiting = true;
		stepper?.to(0);
		waiting = false;
		rebuild();
	};


	// Measured once per width and per series that are on, as every chart of the group asks for it.
	let needed: { key: string; needs: Needs | null } | null = null;

	const needs = (): Needs | null => {
		const width = plotWidth();
		const key = `${width}|${ceilingOf(figure)}|${[...off].join()}|${changeRoom}`;
		// With the room of its trend arrows and brackets, so the plots of a group with one scale stay as high.
		if (needed?.key !== key) needed = { key, needs: width ? (type.scene(data, { ...ask(), agreed: undefined, outerRoom: changeRoom }, layer).needs ?? null) : null };
		return needed.needs;
	};

	fitWith(figure, {
		plot,
		plotHeight: () => lastPlot,
		across: () => goesAcross(type),
		again: () => {
			whole = null;
			needed = null;
			if (!stillBuilding()) go(sceneOf(waiting));
		},
	});

	join(figure, {
		needs,
		apart: !!type.slices || goesAcross(type),
		foot: () => {
			const bottom = move.goal()?.plot?.bottom;
			const box = svg.getBoundingClientRect();
			return bottom === undefined || !svg.viewBox.baseVal?.height ? null : box.top + (bottom * box.height) / svg.viewBox.baseVal.height;
		},
		follow: () => {
			if (!agree()) return;
			const target = sceneOf(waiting);
			go(target, null, timing(target));
		},
		plot,
	});
	const changed = agree();
	if (!waiting) rebuild();
	else if (changed) go(sceneOf(true));
	tellOthers(figure);
	lineUp(figure);
	// A box that the chart fits in gets its size before the chart is in view, so the build does not change it.
	fitAround(figure);

	// The texts again, such as after a translation: the names of the rows and the series, and the annotations. Returns whether any value changed.
	const reread = (): boolean => {
		const next = withGroups(figure, withLooks(figure, readTableOf(figure, type, config), type, lines, config), type, kind, figure.hasAttribute("data-chart-stack")).data;
		const moved = !sameNumbers(numbersOf(data), numbersOf(next));
		// New values too, such as from a script that changes the table; the series keep their place, as their looks do.
		const { names, keys, values, formats, classes, pinned, rowGroups, slices, points, more } = next;
		Object.assign(data, { names, keys, values, formats, classes, pinned, rowGroups, slices, more });
		if (points) data.points = points;
		if (type.slices) writeTotal(figure, data, off, config);
		for (const [series, one] of data.series.entries()) Object.assign(one, { name: next.series[series]?.name ?? one.name, key: next.series[series]?.key ?? one.key });
		references.splice(0, references.length, ...referencesOf(figure));
		changes.splice(0, changes.length, ...changesOf(figure));
		notes.splice(0, notes.length, ...notesOf(figure));
		if (legend) renameLegend(legend, data.series.slice(0, groups ?? count).map((one) => one.name));
		return moved;
	};

	// A new language, or new texts in the table or the annotations, such as from a translation script.
	const stopTexts = followTexts(figure, () => figure.tablechart?.refresh());

	const chart = chartOf(figure, stepper, {
		refresh: () => {
			const moved = reread();
			whole = null;
			needed = null;
			markAutocontrast(figure, config);
			showTable(figure, table, config);
			pick = pickOf(figure, config);
			measureSurface(figure);
			figure.toggleAttribute("data-series-range", !!getComputedStyle(figure).getPropertyValue(endColour).trim());
			highlighted = highlightOf(figure, config, groupSeries);
			const changed = highlight();
			if (!changed) recolour();
			const target = sceneOf(waiting);
			go(target, null, !waiting && (changed || moved) ? timing(target) : null);
			tellOthers(figure);
			lineUp(figure);
		},
		replay,
		// Back to the empty scene, to build again once it is in view.
		reset: () => {
			stepper?.to(0);
			if (atOnce()) return rebuild();
			wait(true);
			go(sceneOf(true));
			watching.again();
		},
		show: (now = false) => {
			if (!waiting || (asking && !now)) return;
			const asked = ++showings;
			asking = !now;

			const start = () => {
				if (asked !== showings) return;
				asking = false;
				if (!waiting) return;
				wait(false);
				measureSurface(figure);
				recolour();
				if (!now) return buildInTurn();
				const scene = sceneOf(false, true);
				checkText(scene);
				fitAround(figure);
				go(scene);
			};

			// As on a page: once a parent that animates in is far enough in, and after the chart before it in a `data-chart-sequence`.
			if (now || atOnce()) return start();
			void entered(figure, config).then(start);
		},
		hide: (now = false) => {
			showings += 1;
			asking = false;
			if (waiting || atOnce()) return;
			wait(true);
			const target = sceneOf(true);
			go(target, null, now ? null : timing(target));
		},
		destroy: () => {
			watching.stop();
			stopTexts();
			stopMenu();
			releaseTip(figure);
			leave(figure);
		},
	});

	figure.tablechart = chart;
	return chart;
};
