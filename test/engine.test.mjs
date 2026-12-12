// The engine without a browser: how marks blend, where values rest, the paths, and the driver on a clock of its own.
//
//   node test/engine.test.mjs
import assert from "node:assert/strict";
import { createServer } from "vite";
import { counted, fail, pass } from "./report.mjs";

// A clock that moves only when the test says so.
let frames = [];
globalThis.requestAnimationFrame = (step) => frames.push(step) && frames.length;
globalThis.cancelAnimationFrame = () => {
	frames = [];
};

const tick = (now) => {
	const due = frames;
	frames = [];
	for (const step of due) step(now);
};

const vite = await createServer({ configFile: false, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
const { blend, haloAt, haloEarly, sameMark, TURN_IN } = await vite.ssrLoadModule("/src/chart/engine/blend.ts");
const { mover } = await vite.ssrLoadModule("/src/chart/engine/mover.ts");
const { withRowClasses } = await vite.ssrLoadModule("/src/chart/scene.ts");
const { stagger } = await vite.ssrLoadModule("/src/chart/engine/stagger.ts");
const { staggeredTime, risingTime, sweepTime } = await vite.ssrLoadModule("/src/chart/timing.ts");
const { sweepOf } = await vite.ssrLoadModule("/src/chart/engine/sweep.ts");
const { withLineStyles } = await vite.ssrLoadModule("/src/chart/line-styles.ts");
const { numberSides } = await vite.ssrLoadModule("/src/chart/charts/line-numbers.ts");
const { rowMarksOf } = await vite.ssrLoadModule("/src/chart/charts/row-marks.ts");
const { middleOf } = await vite.ssrLoadModule("/src/chart/charts/stack-numbers.ts");
const { bordersOf } = await vite.ssrLoadModule("/src/chart/charts/borders.ts");
const { borderShade } = await vite.ssrLoadModule("/src/chart/shade.ts");
const { contrastOf, WCAG } = await vite.ssrLoadModule("/src/chart/colour/core/methods.ts");
const { over } = await vite.ssrLoadModule("/src/chart/colour/core/rgb.ts");
const { endNamesOf } = await vite.ssrLoadModule("/src/chart/charts/end-names.ts");
const { spotOf, clearFor, CORNERS } = await vite.ssrLoadModule("/src/chart/place/legend-corner.ts");
const { easingOf, timeAt } = await vite.ssrLoadModule("/src/chart/engine/ease.ts");
const { notesLast } = await vite.ssrLoadModule("/src/chart/engine/notes-last.ts");
const { cutTiming } = await vite.ssrLoadModule("/src/chart/engine/cut-build.ts");
const { referencePlace } = await vite.ssrLoadModule("/src/chart/annotations/reference-place.ts");
const { buildStart, resizeStart, stepStart } = await vite.ssrLoadModule("/src/chart/engine/starts.ts");
const { levelsOf, reachOf } = await vite.ssrLoadModule("/src/chart/data.ts");
const { stretchesOf } = await vite.ssrLoadModule("/src/chart/place/obstacles.ts");
const { clearFit } = await vite.ssrLoadModule("/src/chart/place/clear-fit.ts");
const { runPath, arcPath, widthShown } = await vite.ssrLoadModule("/src/chart/render/paths.ts");
const { slicePath } = await vite.ssrLoadModule("/src/chart/render/slice-path.ts");
const { sliceAt } = await vite.ssrLoadModule("/src/chart/interaction/rows.ts");
const { fitOf, thinNames } = await vite.ssrLoadModule("/src/chart/place/fit.ts");
const { placeNumbers } = await vite.ssrLoadModule("/src/chart/place/numbers.ts");
const { turnAt } = await vite.ssrLoadModule("/src/chart/charts/line-marks.ts");
const { anglePlaces } = await vite.ssrLoadModule("/src/chart/charts/point-angles.ts");
const { drawnLine, neighboursAt } = await vite.ssrLoadModule("/src/chart/charts/line-shape.ts");
const { niceScale, clearTicks, clearScale, setScale } = await vite.ssrLoadModule("/src/chart/scale/nice.ts");
const { bothScales, numberedFor, askOf } = await vite.ssrLoadModule("/src/chart/sides.ts");
const { formatOf, written } = await vite.ssrLoadModule("/src/chart/format.ts");
const { cellSlot, waitingAt, legendWaits } = await vite.ssrLoadModule("/src/chart/steps/plan.ts");
const { stepBars, stepLines } = await vite.ssrLoadModule("/src/chart/engine/step-move.ts");
const { leavesOut } = await vite.ssrLoadModule("/src/chart/readers/table.ts");
const { pickOf } = await vite.ssrLoadModule("/src/chart/values/pick.ts");
const { lineImportance, sizeImportance } = await vite.ssrLoadModule("/src/chart/values/importance.ts");
const { stackNumbers } = await vite.ssrLoadModule("/src/chart/values/stack.ts");
const { insideAt } = await vite.ssrLoadModule("/src/chart/charts/bar-numbers.ts");
const { flattened, levelsIn } = await vite.ssrLoadModule("/src/chart/charts/flat.ts");
const { hiddenRows, slotsOf, withGroups } = await vite.ssrLoadModule("/src/chart/row-groups.ts");
const { askedOf, mutedBy, seriesOf } = await vite.ssrLoadModule("/src/chart/highlight.ts");
const { runsOf } = await vite.ssrLoadModule("/src/chart/charts/common.ts");
const { throughOf } = await vite.ssrLoadModule("/src/chart/ink.ts");
const { overColumns } = await vite.ssrLoadModule("/src/chart/charts/over-columns.ts");
const { lineSeriesOf } = await vite.ssrLoadModule("/src/chart/mixed.ts");
const { compact, compactRuns, groupSizeOf, lineGroupSizeOf, MOST_BOXES } = await vite.ssrLoadModule("/src/chart/charts/compact.ts");

const base = { class: "", style: "", row: 0, opacity: 1 };
const box = (key, y, height, more = {}) => ({ ...base, kind: "box", key, x: 0, y, width: 10, height, ...more });
const run = (key, tops, more = {}) => ({ ...base, kind: "run", key, xs: tops.map((_top, index) => index * 10), tops, bottoms: null, gaps: tops.map(() => false), smooth: false, ...more });
const text = (key, x, y, more = {}) => ({ ...base, kind: "text", key, x, y, text: "1", ...more });
const scene = (...marks) => ({ width: 100, height: 100, marks });

const data = { names: ["a", "b"], series: [{}, {}, {}], values: [[10, 20], [5, 5], [3, null]] };
const ask = (more) => ({ off: new Set(), stacked: true, smooth: false, empty: false, width: 100, floats: false, ...more });

/** A driver whose painted scenes are kept, and the last one. */
const recorded = () => {
	const painted = [];
	const driver = mover((shown) => painted.push(shown));
	return { driver, painted, last: () => painted.at(-1), mark: (key) => painted.at(-1).marks.find((mark) => mark.key === key) };
};

const tests = {
	"names at the ends of lines start past the last numbers, and are pushed apart where lines end close together": () => {
		const data = { names: ["a", "b"], series: [{ name: "North" }, { name: "South" }], values: [[1, 2], [1, null]], formats: [] };
		const asked = { off: new Set(), stacked: false, empty: false };
		const names = endNamesOf(data, asked, { xs: [10, 50], tops: (series) => (series === 0 ? [40, 30] : [32, 0]), bottoms: () => [90, 90], nameWidth: () => 40, numberWidth: () => 20, nameHeight: 20 });
		assert.deepEqual(names.map((name) => [name.text, name.x, name.y]), [["North", 86, 21], ["South", 46, 41]]);
	},
	"numbers on lines: one line away from its dips, of two the higher above, with more above; always both sides": () => {
		const line = (ys, values) => ({ ys, values });
		const firsts = (sides) => sides.map((rows) => rows.map((row) => row[0] ?? null));
		assert.deepEqual(firsts(numberSides({ lines: [line([100, 160, 100], [5, 2, 5])], area: false })), [["above", "below", "above"]]);
		assert.deepEqual(firsts(numberSides({ lines: [line([100, 160, 100], [5, 2, 5])], area: true })), [["above", "above", "above"]]);
		assert.deepEqual(firsts(numberSides({ lines: [line([50, 150, 150], [1, 1, 1]), line([100, 100, 100], [1, null, 1])], area: false })), [["above", "above", "below"], ["below", null, "above"]]);
		assert.deepEqual(firsts(numberSides({ lines: [line([80], [5]), line([100], [-4]), line([120], [3])], area: false })).map((rows) => rows[0]), ["above", "below", "above"]);
		assert.deepEqual(numberSides({ lines: [line([100], [-3])], area: false })[0][0], ["below", "above"]);
	},

	"a number goes in the middle of the open angle of its line: up on a peak, up and left on a rise, on its first side first": () => {
		const around = (before, after, sides = ["above", "below"]) => ({ point: [100, 100], before, after, sides, gap: 0, width: 20, height: 20 });
		const first = (ask) => anglePlaces(ask)[0];
		const round = ({ x, y }) => [Math.round(x), Math.round(y)];
		assert.deepEqual(round(first(around([50, 150], [150, 150]))), [100, 90]);
		const rise = first(around([50, 150], [150, 50]));
		assert.ok(rise.x < 100 && rise.y < 100);
		assert.ok(first(around([50, 150], [150, 50], ["below", "above"])).x > 100);
		const one = anglePlaces(around(undefined, [150, 100], ["above"]));
		assert.deepEqual([one.length, one.at(-1).straight, round(one.at(-1))], [10, true, [100, 90]]);
	},

	"a line as drawn: in pieces at its gaps, along its curve if smooth, and its neighbours of a point stay on the piece": () => {
		const line = { xs: [0, 40, 80, 120, 160], tops: [100, 20, 100, 50, 60], gaps: [false, false, false, true, false], series: 0 };
		const straight = drawnLine(line, false);
		assert.deepEqual(straight.map((piece) => piece.xs), [[0, 40, 80], [160]]);
		const curve = drawnLine(line, true)[0];
		assert.ok(curve.xs.length > 3 && curve.tops.every((top) => top >= 20 && top <= 100));
		const { before, after } = neighboursAt(straight, 40, 20);
		assert.deepEqual([before, after], [[20, 60], [60, 60]]);
		assert.deepEqual(neighboursAt(straight, 80, 100), { before: [0, 100], after: undefined });
	},

	"a peak or a dip of a line is a turn; the ends and a missing neighbour are not": () => {
		const values = [3, 5, 4, 4, 2, null, 6];
		assert.deepEqual(values.map((_value, row) => turnAt(values, row)), [false, true, false, false, false, false, false]);
		assert.equal(turnAt([5, 1, 5], 1), true);
	},

	"numbers with a choice place per row, the highest first, on the other side where the first is taken": () => {
		const number = (series, top) => ({ ...text(`value|${series}|0`, 50, top - 15, { class: "tablechart-value", anchor: [50, top] }), places: [{ x: 50, y: top - 15 }, { x: 50, y: top + 15 }] });
		const placed = placeNumbers({ ...scene(number(1, 48), number(0, 40), number(2, 56)), width: 200, height: 200 }, { widthOf: () => 10, line: 10 });
		assert.deepEqual(placed.marks.map((mark) => (mark.opacity ? mark.y : null)), [63, 25, 41]);
	},
	"each line gets its look: its header first, then data-chart-lines, or else six solid, six dashed, six dotted": () => {
		const series = (count, own = {}) => Array.from({ length: count }, (_none, index) => ({ name: String(index), line: own[index] ?? null, marker: null }));
		const figure = (asked) => ({ closest: () => (asked ? { getAttribute: () => asked } : null) });
		const plain = withLineStyles(figure(null), series(14, { 1: "dotted" })).map((one) => one.line);
		assert.deepEqual(plain, [null, "dotted", null, null, null, null, "dashed", "dashed", "dashed", "dashed", "dashed", "dashed", "dotted", "dotted"]);
		const ordered = withLineStyles(figure('[{"line":"solid"},{"line":"dashed","marker":"square","open":true}]'), series(3));
		assert.deepEqual(ordered.map((one) => [one.line, one.marker]), [[null, null], ["dashed", "square open"], [null, null]]);
	},
	"a legend inside goes in the first free corner, and the gridlines stop at it": () => {
		const plot = { left: 0, top: 0, right: 200, bottom: 100 };
		const tall = box("bar", 0, 100, { x: 0, width: 30 });
		const grid = { ...base, kind: "segment", key: "grid|20", class: "tablechart-grid", x1: 0, y1: 20, x2: 200, y2: 20, span: true };
		const chart = { width: 200, height: 100, plot, marks: [tall, grid] };
		const spot = spotOf(chart, [40, 20], 8, CORNERS, () => [10, 10]);
		assert.equal(spot.corner, "top right");
		assert.deepEqual(spot.box, [152, 8, 40, 20]);
		const cleared = clearFor(chart, spot).marks.find((mark) => mark.key === "grid|20");
		assert.deepEqual([cleared.x1, cleared.x2], [0, 144]);
		const full = { ...chart, marks: [tall, box("wide", 0, 100, { x: 30, width: 170 })] };
		assert.equal(spotOf(full, [40, 20], 8, CORNERS, () => [10, 10]), null);
	},
	"a line that sweeps in is cut where it is shown, also exactly on a curve": () => {
		const line = { ...base, kind: "run", key: "line", xs: [0, 10, 20], tops: [0, 10, 0], bottoms: null, gaps: [false, false, false], smooth: false };
		assert.equal(runPath({ ...line, reveal: 0.75 }), "M0,0L10,10L15,5");
		assert.equal(runPath({ ...line, reveal: 1 }), runPath(line));
		const curve = runPath({ ...line, smooth: true, reveal: 0.75 });
		assert.ok(curve.endsWith(" 15,7.5") || /,?15,[\d.]+$/.test(curve), curve);
		assert.equal(runPath({ ...line, bottoms: [20, 20, 20], reveal: 0.5 }), runPath({ ...line, bottoms: [20, 20, 20] }));
	},
	"a sweep: lines open from the left at an even speed, points, numbers and names follow their row, areas fade in": () => {
		const settings = { element: 400, most: 2000, least: 500, ratio: 0.25, speed: 1, ease: "ease-in-out" };
		const time = sweepTime(settings, 6);
		assert.deepEqual(time, { duration: 640, stagger: 128, fade: 400 });
		// All lines sweep together in 1.6 element times, whatever the number of rows.
		assert.equal(Math.round(sweepTime(settings, 41).stagger * 40), 640);
		const line = { ...base, kind: "run", key: "line", xs: [0, 50], tops: [0, 0], bottoms: null, gaps: [false, false], smooth: false };
		const area = { ...line, key: "area", bottoms: [9, 9] };
		const dot = { ...base, kind: "point", key: "point", row: 5, x: 50, y: 0, shape: "circle", open: false, size: 3 };
		const number = text("value", 50, -10, { row: 5 });
		const target = scene(line, area, dot, number, { ...base, kind: "text", key: "name|0", x: 0, y: 90, text: "Jan", frame: true });
		const [from, to] = sweepOf(scene(...target.marks.map((mark) => ({ ...mark, opacity: 0 }))), target, time);
		const of = (list, key) => list.marks.find((mark) => mark.key === key);
		assert.deepEqual([of(from, "line").reveal, of(from, "line").opacity, of(to, "line").length, of(to, "line").ease], [0, 1, 1, "linear"]);
		assert.deepEqual([of(from, "area").opacity, of(to, "area").ease], [0, "linear"]);
		assert.deepEqual([of(to, "point").delay, of(to, "value").delay], [1 + 0.048, 1 + 0.096]);
		// A name follows its row as a point does, and starts as the empty scene has it.
		assert.deepEqual([of(to, "name|0").delay, of(from, "name|0").opacity], [0.048, 0]);
	},
	"a build takes the time of the published library: the element time, a quarter of it between rows, from 0.5s to 2s": () => {
		const settings = { element: 400, most: 2000, least: 500, ratio: 0.25, speed: 1, ease: "ease-in-out" };
		assert.deepEqual(staggeredTime(settings, 6), { duration: 400, stagger: 100 });
		assert.deepEqual(staggeredTime(settings, 1), { duration: 500, stagger: 0 });
		const many = staggeredTime(settings, 101);
		assert.equal(many.duration, 400);
		assert.equal(many.stagger, 16);
		assert.equal(risingTime(settings).duration, 640);
		const slow = { ...settings, element: 1000, most: 5000, least: 1250, speed: 0.4 };
		assert.deepEqual(staggeredTime(slow, 6), { duration: 1000, stagger: 250 });
	},
	"a CSS ease as a function: linear, named and cubic-bezier": () => {
		const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not ${expected}`);
		near(easingOf("linear")(0.3), 0.3);
		near(easingOf("ease-in-out")(0.5), 0.5);
		near(easingOf("ease-in-out")(0.25), 0.129);
		near(easingOf("cubic-bezier(0.33, 1, 0.68, 1)")(0.5), 0.875);
		near(easingOf("unknown")(0.25), 0.129);
		near(timeAt("linear", 0.35), 0.35);
		near(timeAt("ease-in-out", easingOf("ease-in-out")(0.3)), 0.3);
		near(timeAt("cubic-bezier(0.33, 1, 0.68, 1)", easingOf("cubic-bezier(0.33, 1, 0.68, 1)")(0.4)), 0.4);
	},
	"a scale that floats starts a step under the lowest value, but not below zero if no value is": () => {
		const floating = (values) => reachOf({ names: values.map(String), series: [{}], values: [values] }, { off: new Set(), stacked: false, empty: false, floats: true });
		assert.equal(floating([1, 40, 60])[0], 0);
		assert.ok(floating([52, 60, 70])[0] > 0);
		assert.ok(floating([-5, 40, 60])[0] < -5);
	},
	"a gridline that comes starts with the ends the other gridlines had, and one that goes ends with their new ends": () => {
		const grid = (key, y, x1, opacity = 1) => ({ ...base, kind: "segment", key, class: "tablechart-grid", x1, y1: y, x2: 100, y2: y, opacity, span: true });
		const { driver, mark } = recorded();
		driver.go(scene(grid("grid|0", 90, 0), grid("grid|50", 50, 0)));
		driver.go(scene(grid("grid|0", 90, 30), grid("grid|25", 70, 30)), null, { duration: 100 });
		tick(0);
		assert.deepEqual([mark("grid|25").x1, mark("grid|25").y1, mark("grid|50").x1], [0, 70, 0]);
		tick(50);
		assert.ok(mark("grid|50").x1 > 0 && mark("grid|50").x1 < 30 && mark("grid|50").y1 === 50);
		tick(100);
		tick(200);
		assert.equal(mark("grid|25").x1, 30);
	},
	"a short mark of an axis that comes fades in at its own place, not at the ends of another mark": () => {
		const axisMark = (key, x1, opacity = 1) => ({ ...base, kind: "segment", key, class: "tablechart-axis", x1, y1: 50, x2: x1 + 4, y2: 50, opacity });
		const { driver, mark } = recorded();
		driver.go(scene(axisMark("mark|20", 30)));
		driver.go(scene(axisMark("mark|20", 30), axisMark("mark|right|20", 400)), null, { duration: 100 });
		tick(0);
		assert.deepEqual([mark("mark|right|20").x1, mark("mark|right|20").opacity], [400, 0]);
	},
	"a point that comes grows from nothing, and one that goes shrinks to nothing": () => {
		const point = (opacity, size = 4) => ({ ...base, kind: "point", key: "p", x: 10, y: 10, shape: "circle", size, opacity });
		assert.equal(blend(point(0), point(1), 0.5).size, 2);
		assert.equal(blend(point(1), point(0), 0.25).size, 3);
		assert.equal(blend(point(1, 2), point(1, 6), 0.5).size, 4);
	},
	"no text moves at a build or rebuild: values, names and new texts fade where they end": () => {
		const empty = scene(box("bar", 100, 0), text("value", 5, 95, { opacity: 0 }), text("name", 5, 120, { opacity: 0, frame: true }));
		const target = scene(box("bar", 40, 60), text("value", 5, 30), text("name", 5, 110, { frame: true }), text("new", 50, 50));
		const shown = scene(box("bar", 60, 40), text("value", 5, 50, { opacity: 0.4 }), text("name", 5, 115, { opacity: 0.8, frame: true }));
		const { driver, painted } = recorded();
		driver.go(target, buildStart(empty, shown, target), { duration: 100 });
		tick(0);
		tick(50);
		tick(90);
		const places = (key) => new Set(painted.map((one) => one.marks.find((mark) => mark.key === key)).filter(Boolean).map((mark) => `${mark.x},${mark.y}`));
		for (const key of ["value", "name", "new"]) assert.equal(places(key).size, 1, `${key} moved`);
		assert.equal(painted[0].marks.find((mark) => mark.key === "name").opacity, 0.8);
		assert.equal(painted[0].marks.find((mark) => mark.key === "bar").height, 0);
	},
	"a resize on every frame keeps the clock of its fade, so a number that no longer fits is gone in time": () => {
		const { driver, mark } = recorded();
		const at = (width) => scene(text("value", width / 2, 10, { opacity: width > 50 ? 1 : 0 }));
		driver.go(at(100));
		let now = 0;
		for (const width of [90, 80, 70, 60, 50, 45, 40, 35, 30, 25, 20, 15]) {
			driver.go(at(width), resizeStart(driver.shown(), at(width)), { duration: 100, keepClock: true });
			tick((now += 10));
		}
		assert.equal(mark("value").opacity, 0);
		assert.equal(mark("value").x, 7.5);
	},
	"a resize puts every mark at its new place at once, and only fades what comes or goes": () => {
		const shown = scene(box("bar", 40, 60), text("kept", 5, 30), text("going", 20, 30), text("coming", 35, 30, { opacity: 0 }));
		const target = scene(box("bar", 20, 80), text("kept", 8, 15), text("going", 30, 15, { opacity: 0 }), text("coming", 50, 15));
		const start = resizeStart(shown, target);
		const of = (key) => start.marks.find((mark) => mark.key === key);
		assert.deepEqual([of("bar").y, of("bar").height, of("kept").x, of("going").x, of("coming").x], [20, 80, 8, 30, 50]);
		assert.deepEqual([of("kept").opacity, of("going").opacity, of("coming").opacity], [1, 1, 0]);
	},
	// Blending.
	"a box halfway is halfway": () => assert.deepEqual(blend(box("a", 0, 10), box("a", 20, 30), 0.5).y, 10),
	"at the end, a mark is the mark of the new scene itself": () => {
		const to = box("a", 20, 30);
		assert.equal(blend(box("a", 0, 10), to, 1), to);
	},
	"marks of another kind do not blend": () => {
		const to = text("a", 5, 5);
		assert.equal(blend(box("a", 0, 10), to, 0.5), to);
	},
	"a mark that goes and stays fades where it was": () => {
		const halfway = blend(box("a", 0, 10), box("a", 80, 10, { stay: true, opacity: 0 }), 0.5);
		assert.deepEqual([halfway.y, halfway.opacity], [0, 0.5]);
	},
	"a mark that comes and stays fades in at its new place": () => {
		const halfway = blend(box("a", 0, 10, { stay: true, opacity: 0 }), box("a", 80, 10), 0.5);
		assert.deepEqual([halfway.y, halfway.opacity], [80, 0.5]);
	},
	"a halo that goes stays while the marks under it go; one that comes is there early": () => {
		const at = (...ask) => Math.round(haloAt(...ask) * 100) / 100;
		assert.deepEqual([at(1, 0, 0.3), at(1, 0, 0.7), at(1, 0, 1)], [1, 0.5, 0]);
		assert.deepEqual([at(0, 1, 0.1), at(0, 1, 0.2)], [0.5, 1]);
	},
	"the class of a row of the table is on the marks of that row only": () => {
		const marks = [{ class: "tablechart-bar", source: { series: 0, row: 1 } }, { class: "tablechart-series", source: { series: 0 } }];
		const scene = withRowClasses({ marks }, [[], ["granny"]]);
		assert.deepEqual(scene.marks.map((mark) => mark.class), ["tablechart-bar granny", "tablechart-series"]);
	},
	"a halo goes early with a number that changes its colour, as over a column": () => {
		const [halo, over] = [{ halo: 1, opacity: 1 }, { halo: 0, opacity: 1, over: 1 }];
		assert.deepEqual([haloEarly(halo, over), haloEarly(over, halo), haloEarly(halo, { ...over, over: 0 })], [TURN_IN, TURN_IN, 0]);
	},
	"a number that goes onto a column moves to its colour and back, and one that comes there has it at once": () => {
		const overInk = { ink: [255, 255, 255], through: [0, 80, 0] };
		const [free, held] = [text("a", 0, 0), text("a", 0, 0, { over: 1, overInk })];
		assert.deepEqual([blend(free, held, 0.5, TURN_IN / 2).over, blend(held, free, 0.5, TURN_IN / 2).over, blend(held, free, 0.9, TURN_IN).over], [0.5, 0.5, 0]);
		assert.deepEqual(blend(held, free, 0.1).overInk, overInk);
		assert.deepEqual([blend({ ...free, opacity: 0 }, held, 0.1).over, blend(held, { ...free, opacity: 0 }, 0.1).over], [1, 1]);
	},
	"a number passes the colour of its column only where that is between its two colours": () => {
		const [black, white, green, yellow] = [[0, 0, 0], [255, 255, 255], [0, 90, 60], [255, 230, 120]];
		assert.deepEqual([throughOf(black, green, white), throughOf(white, green, black)], [green, green]);
		assert.notDeepEqual(throughOf([40, 40, 40], yellow, black), yellow);
	},
	"the bottom of an area blends with its top": () => {
		const halfway = blend(run("a", [0, 0], { bottoms: [10, 10] }), run("a", [20, 20], { bottoms: [30, 30] }), 0.5);
		assert.deepEqual([halfway.tops, halfway.bottoms], [[10, 10], [20, 20]]);
	},
	"a number goes round its middle, at the same distance": () => {
		const halfway = blend(text("a", 10, 0, { around: [0, 0] }), text("a", 0, 10, { around: [0, 0] }), 0.5);
		assert.ok(Math.abs(Math.hypot(halfway.x, halfway.y) - 10) < 1e-9);
	},
	"a number goes round the short way": () => {
		const halfway = blend(text("a", 0, -10, { around: [0, 0] }), text("a", -10, 0, { around: [0, 0] }), 0.5);
		assert.ok(halfway.x < 0 && halfway.y < 0);
	},
	"a slice turns and grows": () => {
		const arc = (start, span) => ({ ...base, kind: "arc", key: "a", cx: 0, cy: 0, inner: 5, outer: 10, start, span });
		const halfway = blend(arc(0, 1), arc(1, 2), 0.5);
		assert.deepEqual([halfway.start, halfway.span], [0.5, 1.5]);
	},
	"a mark is the same, whatever its delay": () => assert.ok(sameMark(box("a", 0, 10), box("a", 0, 10, { delay: 0.3 }))),
	"a mark with another place is not the same": () => assert.ok(!sameMark(run("a", [0, 1]), run("a", [0, 2]))),

	// Where values rest.
	"in a stack, a series that is off lies on the one under it": () => {
		const levels = levelsOf(data, ask({ off: new Set([1]) }));
		assert.deepEqual(levels[1][0], { from: 10, to: 10 });
		assert.deepEqual(levels[2][0], { from: 10, to: 13 });
	},
	"in the empty scene, a stack lies on zero": () => assert.ok(levelsOf(data, ask({ empty: true })).flat().every(({ from, to }) => from === 0 && to === 0)),
	"side by side, a series that is off rests on the bottom of the scale": () => {
		assert.deepEqual(levelsOf(data, ask({ stacked: false, off: new Set([0]) }), 4)[0][1], { from: 4, to: 4 });
	},
	"a missing value side by side rests on the bottom of the scale": () => assert.deepEqual(levelsOf(data, ask({ stacked: false }), 4)[2][1], { from: 4, to: 4 }),
	"the scale reaches zero unless it floats": () => assert.deepEqual(reachOf(data, ask({ stacked: false })), [0, 20]),
	"a floating scale starts a nice step under the lowest value": () => {
		const [low, high] = reachOf({ ...data, values: [[40, 60]] }, ask({ stacked: false, floats: true }));
		assert.ok(low < 40 && low % 5 === 0 && high === 60);
	},
	"the scale leaves out a series that is off": () => assert.deepEqual(reachOf(data, ask({ stacked: false, off: new Set([0]) })), [0, 5]),

	// The paths.
	"a line has a piece per run without a gap": () => assert.equal(runPath(run("a", [1, 2, 3, 4, 5], { gaps: [false, false, true, false, false] })).split("M").length - 1, 2),
	"a straight line goes from point to point": () => assert.equal(runPath(run("a", [1, 2])), "M0,1L10,2"),
	"a smooth line curves": () => assert.match(runPath(run("a", [1, 5, 2], { smooth: true })), /C/),
	"an area goes back along its bottom and closes": () => assert.equal(runPath(run("a", [1, 2], { bottoms: [9, 9] })), "M0,1L10,2L10,9L0,9Z"),
	"a slice keeps half the gap from the line it starts at, also near the middle": () => {
		const xs = [...slicePath({ cx: 0, cy: 0, inner: 0, outer: 100, start: 0, span: Math.PI / 2, gap: 10 }).matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((match) => Number(match[1]));
		assert.ok(xs.every((x) => x >= 5 - 0.01));
	},
	"the slice under the pointer is found by its angle, and off the ring there is none": () => {
		const slice = (series, start, span) => ({ ...base, kind: "arc", key: `slice|${series}`, source: { series, row: 0 }, cx: 0, cy: 0, inner: 50, outer: 100, start, span });
		const ring = { width: 200, height: 200, marks: [slice(0, 0, Math.PI), slice(1, Math.PI, Math.PI)] };
		assert.deepEqual([sliceAt(ring, 75, 0), sliceAt(ring, -75, 0), sliceAt(ring, 10, 0)], [0, 1, null]);
	},
	"a waterfall step starts at the running total and a total at the baseline": () => {
		// Rising, falling and total, with one value per row: 50 total, +20, -10, 60 total.
		const data = { names: ["a", "b", "c", "d"], waterfall: true, values: [[null, 20, null, null], [null, null, -10, null], [50, null, null, 60]] };
		const ask = { off: new Set(), stacked: false, empty: false };
		const ends = levelsOf(data, ask).map((levels) => levels.map(({ from, to }) => `${from}>${to}`));
		assert.deepEqual([ends[2][0], ends[0][1], ends[1][2], ends[2][3]], ["0>50", "50>70", "70>60", "0>60"]);
		assert.deepEqual(reachOf(data, ask), [0, 70]);
	},

	"a waterfall column that waits has no length where it grows from; the closing total at the last connector": () => {
		const data = { names: ["a", "b", "c"], waterfall: true, values: [[null, 20, null], [null, null, null], [50, null, 70]] };
		const levels = levelsOf(data, { off: new Set(), stacked: false, empty: true });
		assert.deepEqual([levels[2][0], levels[0][1], levels[2][2]], [{ from: 0, to: 0 }, { from: 50, to: 50 }, { from: 70, to: 70 }]);
	},

	"a slice too narrow for its gaps has no path": () => assert.equal(slicePath({ cx: 0, cy: 0, inner: 50, outer: 100, start: 0, span: 0.05, gap: 10 }), ""),
	"a slice without span has no path": () => assert.equal(arcPath({ cx: 0, cy: 0, inner: 5, outer: 10, start: 0, span: 0 }), ""),
	"a whole ring is two halves": () => assert.equal(arcPath({ cx: 0, cy: 0, inner: 5, outer: 10, start: 0, span: 2 * Math.PI }).split("Z").length - 1, 2),

	// The stagger.
	"a stagger delays each row, and a line over them sweeps in as long as the rows take": () => {
		const staggered = stagger(scene(box("a", 0, 1, { row: 2 }), run("b", [0, 0, 0])), 0.1);
		assert.equal(staggered.marks[0].delay, 0.2);
		assert.deepEqual([staggered.marks[1].length, staggered.marks[1].ease], [0.2, "linear"]);
	},

	// The driver.
	"without timing, the new scene is there at once": () => {
		const { driver, last } = recorded();
		const target = scene(box("a", 0, 10));
		driver.go(target);
		assert.equal(last(), target);
	},
	"a move starts where the marks are, before the first frame": () => {
		const { driver, mark } = recorded();
		driver.go(scene(box("a", 0, 10)));
		driver.go(scene(box("a", 100, 10)), null, { duration: 100 });
		assert.equal(mark("a").y, 0);
	},
	"the clock starts on the first frame": () => {
		const { driver, mark } = recorded();
		driver.go(scene(box("a", 0, 10)));
		driver.go(scene(box("a", 100, 10)), null, { duration: 100 });
		tick(5000);
		assert.equal(mark("a").y, 0);
		tick(5050);
		assert.ok(mark("a").y > 50 && mark("a").y < 100);
	},
	"a click during a move goes on from where the marks are": () => {
		const { driver, mark } = recorded();
		driver.go(scene(box("a", 0, 10)));
		driver.go(scene(box("a", 100, 10)), null, { duration: 100 });
		tick(0);
		tick(50);
		const there = mark("a").y;
		driver.go(scene(box("a", 0, 10)), null, { duration: 100 });
		assert.equal(mark("a").y, there);
	},
	"a mark that is new fades in at its place": () => {
		const { driver, mark } = recorded();
		driver.go(scene());
		driver.go(scene(box("a", 40, 10)), null, { duration: 100 });
		assert.deepEqual([mark("a").y, mark("a").opacity], [40, 0]);
	},
	"a mark that is gone fades out where it is, and is left out at the end": () => {
		const { driver, mark, last } = recorded();
		driver.go(scene(box("a", 40, 10)));
		driver.go(scene(), null, { duration: 100 });
		tick(0);
		tick(50);
		assert.ok(mark("a").opacity > 0 && mark("a").opacity < 1 && mark("a").y === 40);
		tick(200);
		assert.equal(last().marks.length, 0);
	},
	"a mark that does not move is the same object on every frame": () => {
		const { driver, painted } = recorded();
		driver.go(scene(box("a", 0, 10), box("b", 0, 10)));
		const target = scene(box("a", 0, 10), box("b", 50, 10));
		driver.go(target, null, { duration: 100 });
		tick(0);
		tick(50);
		assert.ok(painted.slice(-3).every((shown) => shown.marks[0] === target.marks[0]));
	},
	"a mark with a delay waits": () => {
		const { driver, mark } = recorded();
		driver.go(scene(box("a", 0, 10)));
		driver.go(scene(box("a", 100, 10, { delay: 0.5 })), null, { duration: 100 });
		tick(0);
		tick(40);
		assert.equal(mark("a").y, 0);
		tick(100);
		assert.ok(mark("a").y > 0);
	},
	"finish puts every mark at its end at once": () => {
		const { driver, last } = recorded();
		driver.go(scene(box("a", 0, 10)));
		const target = scene(box("a", 100, 10));
		driver.go(target, null, { duration: 100 });
		driver.finish();
		assert.equal(last(), target);
	},
	"a path has at most two points per pixel across, from its first row to its last": () => {
		const tops = Array.from({ length: 1000 }, (_top, index) => 50 + 40 * Math.sin(index));
		const path = runPath(run("a", tops, { xs: tops.map((_top, index) => index / 10) }));
		const points = path.match(/[ML][^MLZ]+/g);
		assert.ok(points.length <= 2 * 100 + 2, `${points.length} points`);
		assert.equal(points[0], `M0,${Math.round(tops[0] * 100) / 100}`);
		assert.ok(points.at(-1).startsWith("L99.9,"));
	},
	"a thinned area keeps the rows of the one under it": () => {
		const xs = Array.from({ length: 500 }, (_x, index) => index / 7);
		const lower = xs.map((_x, index) => 60 + 10 * Math.sin(index));
		const upper = lower.map((top, index) => top - 5 - (index % 3));
		const under = runPath(run("under", lower, { xs, bottoms: xs.map(() => 100) }));
		const over = runPath(run("over", upper, { xs, bottoms: lower }));
		const split = (path) => {
			const pairs = path.replace("Z", "").split(/[ML]/).filter(Boolean);
			const turn = pairs.findIndex((pair, index) => index > 0 && Number(pair.split(",")[0]) <= Number(pairs[index - 1].split(",")[0]));
			return [pairs.slice(0, turn), pairs.slice(turn).reverse()];
		};
		const [underTop, underBottom] = split(under);
		const [, overBottom] = split(over);
		assert.deepEqual(overBottom, underTop);
		assert.equal(underBottom.length, 2);
	},
	"a long straight line drops points within a quarter pixel, while short and smooth lines keep theirs": () => {
		const xs = Array.from({ length: 200 }, (_x, index) => index * 3);
		const plateau = xs.map((_x, index) => (index < 100 ? 40 : 80));
		const flatPoints = runPath(run("flat", plateau, { xs })).match(/[ML][^ML]+/g);
		assert.equal(flatPoints.length, 4);
		assert.equal(flatPoints[0], "M0,40");
		assert.equal(flatPoints.at(-1), "L597,80");

		const curve = xs.map((_x, index) => 50 + 30 * Math.sin(index / 25));
		const simplified = runPath(run("curve", curve, { xs })).match(/[ML][^ML]+/g);
		assert.ok(simplified.length < 40 && simplified.length > 10, `${simplified.length} points`);

		const short = Array.from({ length: 64 }, () => 40);
		assert.equal(runPath(run("short", short)).match(/[ML][^ML]+/g).length, 64);

		const smooth = runPath(run("smooth", plateau, { xs, smooth: true }));
		assert.equal(smooth.match(/C/g).length, 199);
	},
	"a number that covers a point or an earlier number is left out; one inside a stack part stays": () => {
		const number = (key, x, more = {}) => ({ ...base, kind: "text", class: "tablechart-value", key, x, y: 50, text: "10", ...more });
		const point = { ...base, kind: "point", key: "point|0|0", x: 200, y: 50, size: 4, shape: "circle" };
		const kept = placeNumbers(scene(number("value|0|0", 20), number("value|1|0", 25), number("value|0|1", 200), number("value|1|1", 205, { data: { place: "inside" } }), point), { widthOf: () => 16, line: 12 });
		const shown = kept.marks.filter((mark) => mark.kind === "text" && mark.opacity).map((mark) => mark.key);
		assert.deepEqual(shown, ["value|0|0", "value|1|1"]);
	},
	"texts get smaller together, down to a least share, or do not fit": () => {
		assert.equal(fitOf([40, 50], 50, 0.7), 1);
		assert.equal(fitOf([40, 60], 48, 0.7), 0.8);
		assert.equal(fitOf([40, 90], 50, 0.7), 0);
		assert.equal(fitOf([40, 90], 50, 0.5), 50 / 90);
	},
	"names that would touch are thinned to every second, third or more, from the first": () => {
		const names = Array.from({ length: 10 }, (_name, index) => ({ ...base, kind: "text", key: `name|${index}`, x: index * 20, y: 90, text: "name" }));
		const shown = thinNames(names, () => 30, 12).map((name) => name.opacity);
		assert.deepEqual(shown, [1, 0, 1, 0, 1, 0, 1, 0, 1, 0]);
	},
	"at the build a value fades in once its mark has nearly settled; at a toggle it fades in and out with its mark": () => {
		const coming = (progress, time) => blend(text("t", 0, 100, { opacity: 0, late: true }), text("t", 0, 0), progress, time);
		const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
		near(coming(0.5, 0.2).y, 50);
		near(coming(0.875, 0.5).opacity, 0);
		near(coming(0.95, 0.675).opacity, 0.5);
		near(coming(0.99, 0.85).opacity, 1);
		near(blend(text("t", 0, 100, { opacity: 0 }), text("t", 0, 0), 0.4, 0.2).opacity, 0.4);
		const waiting = blend(text("t", 0, 100, { opacity: 0, stay: true, late: true }), text("t", 0, 0), 0.95, 0.675);
		near(waiting.y, 0);
		near(waiting.opacity, 0.5);
		const going = (progress) => blend(text("t", 0, 0), text("t", 0, 0, { opacity: 0 }), progress);
		near(going(0.4).opacity, 0.6);
		near(going(0.4).opacity, blend(box("b", 0, 10), box("b", 0, 10, { opacity: 0 }), 0.4).opacity);
	},
	"numbers of the axis cross-fade: the old ones go over the first 60% of the time, the new ones come over the last 60%": () => {
		const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
		const old = (time) => blend(text("tick|20", 0, 0, { frame: true }), text("tick|20", 0, 0, { frame: true, opacity: 0 }), 0.5, time).opacity;
		const fresh = (time) => blend(text("tick|75", 0, 0, { frame: true, opacity: 0 }), text("tick|75", 0, 0, { frame: true }), 0.5, time).opacity;
		near(old(0.3), 0.5);
		near(fresh(0.4), 0);
		near(fresh(0.7), 0.5);
		near(old(0.5) + fresh(0.5), 1 / 6 + 1 / 6);
	},
	"a scale ends on whole steps, also below zero": () => {
		const scale = niceScale(-9, 15, 210, 48);
		assert.deepEqual([scale.min, scale.max, scale.step], [-10, 15, 5]);
		assert.deepEqual(scale.ticks, [-10, -5, 0, 5, 10, 15]);
	},
	"two axes have zero and every number at the same height, and the right shows its numbers where the left does": () => {
		const climate = { names: ["Jan", "Feb", "Mar", "Apr"], series: [{ name: "Rain" }, { name: "Temperature" }], values: [[67, 56, 53, 41], [-3.4, 3.8, 6.6, 9.9]] };
		const asked = { off: new Set(), stacked: false, smooth: false, empty: false, width: 400, floats: false, axis: null, grid: true, right: new Set([1]) };
		const { left, right, leftTicks, rightTicks } = bothScales(climate, asked, 5, 170, () => 25);
		assert.equal(left.ticks.length, right.ticks.length);
		assert.equal(left.ticks.indexOf(0), right.ticks.indexOf(0));
		assert.ok(left.max >= 67 && right.max >= 9.9 && right.min <= -3.4);
		assert.deepEqual(rightTicks, right.ticks.filter((_value, index) => leftTicks.includes(left.ticks[index])));
		assert.deepEqual([...askOf(climate, asked, false).off], [1]);
	},
	"an axis shows numbers only on the side of zero where its series have values": () => {
		const rain = numberedFor([67, 56]);
		assert.deepEqual([-20, 0, 20].map(rain), [false, true, true]);
		const both = numberedFor([-3, 9]);
		assert.deepEqual([-20, 0, 20].map(both), [true, true, true]);
	},
	"with fewer numbers, the scale ends on one of them, above the highest value": () => {
		const scale = clearScale(0, 138, { min: 0, max: 140, step: 20, ticks: [0, 20, 40, 60, 80, 100, 120, 140] }, 150, () => 25);
		assert.deepEqual([scale.max, scale.step, scale.ticks], [150, 50, [0, 50, 100, 150]]);
	},
	"ticks that would touch go to the next step of 1, 2 or 5: after 20 comes 50": () => {
		const scale = { min: 0, max: 140, step: 20, ticks: [0, 20, 40, 60, 80, 100, 120, 140] };
		assert.deepEqual(clearTicks(scale, 150, () => 25), [0, 50, 100]);
		assert.deepEqual(clearTicks(scale, 600, () => 25), scale.ticks);
	},
	"a number is written as the table writes it, in the language of the page": () => {
		globalThis.document = { documentElement: { lang: "nl" } };
		const cells = [{ number: "4.5", prefix: "", suffix: "%", missing: false }, { number: "3.25", prefix: "", suffix: "%", missing: false }, { number: "", prefix: "", suffix: "", missing: true }];
		const format = formatOf(cells);
		assert.deepEqual(format, { prefix: "", suffix: "%", decimals: 2 });
		assert.equal(written(4.5, format), "4,50%");
		assert.equal(written(5, format, 0), "5%");
		delete globalThis.document;
	},
	"columns and bars never have more boxes than the most, and columns are at least 2 pixels apart": () => {
		assert.equal(groupSizeOf(100, 2, 1000), 1);
		assert.ok(Math.ceil(100_000 / groupSizeOf(100_000, 2, null)) * 2 <= MOST_BOXES);
		assert.ok(Math.ceil(10_000 / groupSizeOf(10_000, 1, 390)) <= 195);
	},
	"a group shows its tallest value side by side, and its largest stack whole": () => {
		const table = { names: ["a", "b", "c", "d"], series: [{}, {}], values: [[1, -9, 3, 4], [8, 1, 1, null]] };
		const beside = compact(table, ask({ stacked: false }), 2);
		assert.deepEqual(beside.names, ["a", "c"]);
		assert.deepEqual(beside.values, [[-9, 4], [8, 1]]);
		assert.deepEqual(compact(table, ask(), 2).values, [[-9, 3], [1, 1]]);
		assert.deepEqual(compact(table, ask({ off: new Set([0]) }), 2).values, [[1, 3], [8, 1]]);
	},
	"a group of a line keeps its lowest and highest row in order, and a stack keeps the same rows for every series": () => {
		assert.equal(lineGroupSizeOf(600, 300), 1);
		assert.equal(lineGroupSizeOf(3000, 300), 10);
		const table = { names: ["a", "b", "c", "d", "e", "f"], series: [{}, {}], values: [[5, 9, 1, 2, 2, null], [1, 1, 1, null, null, null]] };
		const beside = compactRuns(table, ask({ stacked: false }), 3);
		assert.deepEqual(beside.names, ["a", "c", "d", "f"]);
		assert.deepEqual(beside.values, [[9, 1, 2, 2], [1, 1, null, null]]);
		assert.deepEqual(compactRuns(table, ask(), 3).values, [[9, 1, 2, null], [1, 1, null, null]]);
	},

	"a number in a stack is in the middle of its band, moved inwards at the ends, and left out where it has no room": () => {
		const ask = { xs: [50, 150, 250], band: 100, height: 20, point: 4, tops: [[80, 80, 80], [20, 75, 20]], bottoms: [[100, 100, 100], [80, 80, 80]], values: [[5, 5, 5], [15, 1, -2]], on: [0, 1] };
		assert.deepEqual(middleOf(ask, 1, 0, 30), { x: 69, y: 50, room: true });
		assert.equal(middleOf(ask, 0, 2, 30).x, 231);
		assert.equal(middleOf(ask, 0, 1, 30).room, false);
		assert.equal(middleOf(ask, 1, 1, 30).room, false);
		assert.equal(middleOf(ask, 1, 2, 30).room, false);
		assert.equal(middleOf(ask, 1, 0, 97).room, false);
	},

	"side by side, an edge is a closed line inside a bar apart from its base; a stack has one outline, with opaque bridges over its gaps": () => {
		const [red, white] = [[255, 0, 0, 0.5], [255, 255, 255]];
		const part = (series, from, to, cut, place = 10) => ({ series, row: 0, from, to, cut, place, thickness: 20, opacity: 1 });
		const byKey = (marks) => Object.fromEntries(marks.map((mark) => [mark.key.split("|").slice(3).join("|"), mark]));
		const bar = byKey(bordersOf([part(0, 0, 50, 0)], { across: true, inks: [red], width: 2 }));
		assert.deepEqual([bar.tip.x1, bar.tip.y1, bar.start.y1, bar.base.opacity, bar.tip.ink], [49, 12, 11, 0, red]);
		const parts = [part(0, 100, 60, 2), part(1, 60, 20, 0)];
		const marks = bordersOf(parts, { across: false, inks: [red, null], width: 1, outline: red, fills: [white, [0, 0, 255]] });
		const [lower, upper] = [byKey(marks.filter((mark) => mark.key.startsWith("border|0"))), byKey(marks.filter((mark) => mark.key.startsWith("border|1")))];
		assert.deepEqual([lower.start.y1, lower.start.y2, lower.tip.opacity, upper.start.y2, upper.tip.opacity, upper.tip.y1], [100, 62, 0, 20, 1, 20.5]);
		assert.deepEqual([lower.bridge0.y1, lower.bridge0.y2, lower.bridge0.x1, lower.bridge0.opacity, upper.bridge0.opacity], [62, 60, 10.5, 1, 0]);
		assert.deepEqual(lower.bridge0.ink.map(Math.round), [191, 64, 128], "opaque, the mean of the outline over both parts");
		const flat = byKey(bordersOf([part(0, 100, 60, 0), part(1, 60, 60, 0)], { across: false, inks: [red, red], width: 1, outline: red, fills: [white, white] }).filter((mark) => mark.key.startsWith("border|1")));
		const under = byKey(bordersOf([part(0, 100, 60, 0), part(1, 60, 60, 0)], { across: false, inks: [red, red], width: 1, outline: red, fills: [white, white] }).filter((mark) => mark.key.startsWith("border|0")));
		assert.deepEqual([flat.tip.opacity, flat.start.opacity, under.tip.opacity], [1, 1, 0], "a flat part at the top keeps the end line");
	},

	"an edge is a darker shade of the hue of its parts, as transparent as its contrast allows": () => {
		const [white, black] = [[255, 255, 255], [20, 20, 20]];
		const light = [143, 211, 200];
		const edge = borderShade([light], black, white, WCAG);
		assert.ok(edge[3] < 1 && contrastOf(WCAG, over(edge, light), white) >= 3, String(edge));
		assert.ok(edge[1] > edge[0], "keeps a green-blue hue");
	},

	"a number that cannot be seen at one end keeps its place next to its anchor, so it comes and goes with its mark alike": () => {
		const number = (y, anchorY, opacity) => ({ ...text("value|1|0", 50, y, { opacity }), anchor: [50, anchorY] });
		assert.equal(blend(number(80, 90, 0), number(30, 40, 1), 0.5).y, 55, "comes from next to where its mark was");
		assert.equal(blend(number(30, 40, 1), number(80, 90, 0), 0.5).y, 55, "goes to next to where its mark goes");
		assert.equal(blend(text("value|1|0", 50, 80, { opacity: 0 }), text("value|1|0", 50, 30), 0.5).y, 30, "without an anchor: at its place");
	},

	"a number in a stack fades and is cut off by its part, as the part gets smaller than the number": () => {
		const number = (clip, opacity) => ({ ...text("value|1|0", 50, 50, { opacity }), clip, size: [20, 10] });
		const half = blend(number([40, 40, 20, 20], 1), number([40, 50, 20, 0], 0), 0.5);
		assert.deepEqual([half.clip, half.opacity], [[40, 45, 20, 10], 0.5]);
	},

	"an edge changes its colour with the move": () => {
		const line = (ink, opacity = 1) => ({ kind: "segment", key: "border|1|0|tip", class: "tablechart-border", style: "", row: 0, opacity, x1: 0, y1: 0, x2: 10, y2: 0, ink });
		assert.deepEqual(blend(line([255, 255, 255]), line([100, 50, 0]), 0.5).ink, [177.5, 152.5, 127.5]);
	},

	"steps: a cell waits for its own step, else that of its series, else its row; its slot keeps the order within the step": () => {
		const plan = { rows: [{ step: 0, slot: 0 }, { step: 1, slot: 0 }], series: [{ step: null }, { step: 2 }], cells: [[{ step: null, slot: 0 }, { step: null, slot: 0 }], [{ step: 3, slot: 0 }, { step: null, slot: 0 }]], notes: [], count: 4, indexes: [] };
		const waits = (shown) => [[0, 0], [0, 1], [1, 0], [1, 1]].map(([series, row]) => waitingAt(plan, shown)(series, row));
		assert.deepEqual(waits(0), [true, true, true, true]);
		assert.deepEqual(waits(1), [false, true, true, true]);
		assert.deepEqual(waits(3), [false, true, false, false]);
		assert.deepEqual([cellSlot(plan, 0, 1), cellSlot(plan, 1, 1)], [0, 1]);
		assert.deepEqual([legendWaits(plan, 0, 3), legendWaits(plan, 0, 4), legendWaits(plan, 1, 2), legendWaits(plan, 1, 3)], [true, false, true, false]);
	},

	"steps: a value that waits rests as one that is off, and the scale still reaches it": () => {
		const waiting = (series, row) => series === 0 && row === 1;
		assert.deepEqual(levelsOf(data, ask({ waiting }))[0][1], { from: 0, to: 0 });
		assert.deepEqual(levelsOf(data, ask({ waiting }))[1][1], { from: 0, to: 5 });
		assert.deepEqual(reachOf(data, ask({ waiting })), [0, 25]);
	},

	"a step forward: bars come one slot after the other, a total with the last part of its row": () => {
		const arriving = (series, row) => (row === 1 ? series : null);
		const stepped = stepBars(scene(box("bar|0|1", 0, 10), box("bar|1|1", 0, 10), box("bar|0|0", 0, 10), text("total|1", 0, 0), text("name|0", 0, 0)), arriving, 2, 0.25);
		assert.deepEqual(stepped.marks.map((mark) => mark.delay), [0, 0.25, undefined, 0.25, undefined]);
	},

	"a step forward starts from the screen, with a number that arrives at its end, to fade in late": () => {
		const shown = scene(text("value|0|1", 50, 95, { opacity: 0 }), text("value|0|0", 20, 40), box("bar|0|1", 95, 0));
		const target = scene(text("value|0|1", 50, 30), text("value|0|0", 20, 40), box("bar|0|1", 40, 55));
		const [arriving, staying, column] = stepStart(shown, target).marks;
		assert.deepEqual([arriving.y, arriving.late, staying.late, column.y], [30, true, undefined, 95]);
	},

	"a step forward on columns: a line over them grows from the first slot of its rows until the last column has grown": () => {
		const arriving = (series, row) => (row >= 1 ? row - 1 : null);
		const point = (row) => ({ ...text(`point|1|${row}`, 0, 0, { row }), kind: "point" });
		const [line] = stepBars(scene(run("line|1", [1, 2, 3, 4]), point(0), point(1), point(2), point(3)), arriving, 2, 0.25).marks;
		assert.deepEqual([line.delay, line.length, line.ease], [0, 1.5, "linear"]);
	},

	"a step forward: a line grows over the rows that arrive, and their points fade in while it grows towards them": () => {
		const arriving = (series, row) => (series === 0 && row >= 2 ? row - 2 : null);
		const stepped = stepLines(scene(run("line|0", [1, 2, 3, 4]), { ...text("point|0|3", 0, 0), kind: "point" }, text("value|0|1", 0, 0), run("line|1", [1, 2, 3, 4])), arriving, 4, 0.5);
		const [line, point, number, other] = stepped.marks;
		assert.deepEqual([line.length, line.ease], [1, "linear"]);
		assert.deepEqual([point.delay, point.length], [0.5, 0.5]);
		assert.deepEqual([number.delay, other.length], [undefined, undefined]);
	},

	"a number inside a column takes its first free place, clear of lines and numbers, and is left out with none": () => {
		const line = (y) => ({ xs: [0, 200], tops: [y, y], gaps: [false, false] });
		const number = (key, x, more = {}) => ({ ...text(key, x, 20), class: "tablechart-value", data: { place: "inside" }, places: [{ x, y: 20 }, { x, y: 80 }], ...more });
		const placed = (marks, lines = []) => placeNumbers({ ...scene(...marks), width: 200, height: 100 }, { widthOf: () => 10, line: 10, lines }).marks.map((mark) => (mark.opacity ? mark.y : null));
		assert.deepEqual(placed([number("value|0|0", 50)], [line(20)]), [80]);
		assert.deepEqual(placed([text("value|1|0", 50, 20, { class: "tablechart-value" }), number("value|0|0", 50)]), [20, 80]);
		assert.deepEqual(placed([number("value|0|0", 50)], [line(20), line(80)]), [null]);
	},

	"a number keeps its place beside its point from the whole chart, if it is free there": () => {
		const number = (more) => text("value|0|0", 50, 20, { class: "tablechart-value", anchor: [50, 30], places: [{ x: 50, y: 20 }, { x: 50, y: 40 }], ...more });
		const whole = scene(number({ y: 60, anchor: [50, 50] }));
		const placed = (lines = []) => placeNumbers({ ...scene(number()), width: 200, height: 100 }, { widthOf: () => 10, line: 10, lines, whole }).marks[0].y;
		assert.equal(placed(), 40);
		assert.equal(placed([{ xs: [0, 200], tops: [40, 40], gaps: [false, false] }]), 20);
	},

	"a chart leaves numbers out if a value that is on has no number; the total of a stack of one part is its number": () => {
		const table = { values: [[10, 20], [null, 5]] };
		const all = scene(text("value|0|0", 0, 0), text("value|0|1", 0, 0), text("value|1|1", 0, 0));
		const off = new Set();
		assert.equal(leavesOut(all, table, { off }), false);
		const some = scene(text("total|0", 0, 0), text("total|1", 0, 0), text("value|0|1", 0, 0), text("value|1|1", 0, 0, { opacity: 0 }));
		assert.equal(leavesOut(some, table, { off }), true);
		assert.equal(leavesOut(some, table, { off: new Set([1]) }), false);
		assert.equal(leavesOut(some, table, { off, waiting: (series) => series === 1 }), false);
	},

	"the importance of values: on a line its key rows, on columns the highest and the lowest and then the largest": () => {
		const values = [5, 9, 2, null, 7, 6];
		assert.deepEqual([...lineImportance(values, ["first", "last", "highest", "lowest", "outliers"]).keys()], [5, 0, 1, 2]);
		assert.deepEqual([...lineImportance(values, ["last"], [false, false, false, false, true]).keys()], [4, 5]);
		assert.deepEqual([...lineImportance(values, []).keys()], []);
		assert.deepEqual([...sizeImportance(values, false).keys()], [1, 2, 4, 5, 0]);
		const steady = [10, 10, 10, 10, 30, 10, 10, 10, 10, 10];
		assert.ok([...lineImportance(steady, ["outliers"]).keys()].includes(4));
	},

	"data-chart-values: auto, all, none, the words for a line and those for a stack": () => {
		const pick = (words) => pickOf({ getAttribute: () => words }, { values: "auto" });
		assert.deepEqual([pick("auto").mode, pick("all").mode, pick("none").mode, pick("first last").mode, pick("auto last").mode], ["auto", "all", "set", "set", "auto"]);
		assert.deepEqual([pick("none").keys, pick("last first").keys, pick("auto last").keys], [[], ["first", "last"], ["last"]]);
		assert.deepEqual([pick("total").stack, pick("first").stack], ["total", "auto"]);
	},

	"a stack of one part has no number inside it, and stacks that add up to the same have no totals": () => {
		const of = (values) => stackNumbers({ names: values[0], values }, values.map((_one, index) => index), "auto");
		const mixed = of([[10, 20], [5, null]]);
		assert.deepEqual([mixed.parts(0), mixed.parts(1), mixed.totals], [true, false, true]);
		const full = of([[60, 70], [40, 30]]);
		assert.deepEqual([full.parts(0), full.totals], [true, false]);
	},

	"numbers of a series that do not fit: the most important first, and of a line only those": () => {
		const row = (index, importance, more = {}) => text(`value|0|${index}`, 20 + index * 8, 20, { class: "tablechart-value", importance, ...more });
		const placed = (marks) => placeNumbers({ ...scene(...marks), width: 200, height: 100 }, { widthOf: () => 20, line: 10 }).marks.map((mark) => mark.opacity);
		assert.deepEqual(placed([row(0, 2), row(1, 1), row(2, 0), row(3, 3)]), [0, 0, 1, 0]);
		const spot = (index, importance) => row(index, importance, { anchor: [20 + index * 8, 30], places: [{ x: 20 + index * 8, y: 20 }, { x: 20 + index * 8, y: 45 }] });
		assert.deepEqual(placed([spot(0, 0), spot(1, null), spot(2, null), spot(3, 1)]), [1, 0, 0, 1]);
	},

	"a number inside its bar: as far from its end or start as from the sides, or in the middle": () => {
		const column = { across: false, foot: 200, end: 100, thickness: 40, width: 20, height: 25, widest: 20 };
		assert.deepEqual([insideAt(column), insideAt({ ...column, align: "center" }), insideAt({ ...column, align: "start" })], [117, 150, 183]);
		const below = { ...column, foot: 100, end: 200 };
		assert.deepEqual([insideAt(below), insideAt({ ...below, align: "start" })], [183, 117]);
		const bar = { across: true, foot: 0, end: 100, thickness: 30, width: 20, height: 14, widest: 20 };
		assert.deepEqual([insideAt(bar), insideAt({ ...bar, align: "start" })], [82, 18]);
	},

	"a step line has two points per row, at its edges, and a number per level": () => {
		const flat = flattened(run("line|0", [5, 5, 9], { bottoms: [1, 2, 3], gaps: [false, false, true] }), 10);
		assert.deepEqual([flat.xs, flat.tops, flat.bottoms, flat.gaps], [[-5, 5, 5, 15, 15, 25], [5, 5, 5, 5, 9, 9], [1, 1, 2, 2, 3, 3], [false, false, false, false, true, true]]);
		assert.equal(runPath({ ...flat, bottoms: null, gaps: flat.gaps.map(() => false) }), "M-5,5L5,5L5,5L15,5L15,9L25,9");
		assert.deepEqual(levelsIn([4, 4, null, null, 4, 2]), [[0, 1], [0, 1], [2, 2], [3, 3], [4, 4], [5, 5]]);
	},

	"a step line goes up or down to a row before it goes across it, and shows nothing of a row that waits": () => {
		const flat = (reveal) => flattened(run("line|0", [5, 9], { reveal }), 10);
		assert.equal(runPath(flat(0.5)), "M-5,5L5,5");
		assert.equal(runPath(flat(0.5 + 0.0875)), "M-5,5L5,5L5,7");
		assert.equal(runPath(flat(0.5 + 0.3375)), "M-5,5L5,5L5,9L10,9");
		assert.equal(runPath(flat(1)), "M-5,5L5,5L5,9L15,9");
		assert.deepEqual([0.5, 0.5 + 0.0875, 1].map((reveal) => widthShown(flat(reveal))), [0.5, 0.5, 1]);
	},

	"how many stretches of a line a box is over": () => {
		const dip = { xs: [0, 10, 20], tops: [0, 40, 0], gaps: [false, false, false] };
		assert.deepEqual([stretchesOf([0, 10, 20, 5], [dip]), stretchesOf([0, 10, 8, 5], [dip]), stretchesOf([0, 60, 20, 5], [dip])], [2, 1, 0]);
	},

	"numbers side by side are as large as they can be without touching a bar or each other": () => {
		const at = (x, y, width) => (size) => [x - (width * size) / 2, y - 10 * size, width * size, 20 * size];
		const both = (...makers) => (size) => makers.map((make) => make(size));
		const frame = [0, 0, 400, 200];
		assert.equal(clearFit(both(at(100, 50, 80), at(300, 50, 80)), [], frame), 1);
		assert.equal(clearFit(both(at(100, 50, 80), at(160, 50, 80)), [], frame), 0.75);
		assert.equal(clearFit(both(at(100, 50, 80)), [[130, 0, 20, 200]], frame), 0.75);
		assert.equal(clearFit(both(at(100, 50, 80), at(120, 50, 80)), [], frame), null);
	},

	"the size of the numbers moves with them, and those that come or go have the same size as the others": () => {
		const [small, large] = [text("a", 0, 0, { fit: 0.6 }), text("a", 0, 0)];
		assert.equal(blend(small, large, 0.5).fit, 0.8);
		assert.equal(blend(small, { ...large, opacity: 0 }, 0.5).fit, 0.8);
		assert.equal(blend({ ...small, opacity: 0 }, large, 0.5).fit, 0.8);
		assert.equal(blend(large, large, 0.5).fit, undefined);
	},

	"a number that goes keeps its text, and one that comes has its new text": () => {
		const [total, none] = [text("total|0", 0, 0, { text: "70" }), text("total|0", 0, 0, { text: "0", opacity: 0 })];
		assert.deepEqual([blend(total, none, 0.5).text, blend(none, total, 0.5).text, blend(total, { ...total, text: "80" }, 0.5).text], ["70", "70", "80"]);
	},

	"a set scale: its ends or its numbers, longer where a value is past it": () => {
		assert.deepEqual(setScale([0, 100], 0, 72, 5), { min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] });
		assert.deepEqual(setScale([0, 25, 50], 0, 72, 5), { min: 0, max: 72, step: 0, ticks: [0, 25, 50] });
		assert.deepEqual([setScale([1.2, 2.2], 1.52, 1.84, 5).min, setScale([1.2, 2.2], 1, 1.84, 5).min], [1.2, 1]);
		assert.deepEqual(clearTicks(setScale([0, 25, 50], 0, 72, 5), 10, () => 30), [0, 25, 50]);
	},

	"colours by group: a series per group with its own rows, and one without a name for the rows without a group": () => {
		const figure = { style: { setProperty: () => {} } };
		const table = { names: ["a", "b", "c", "d"], series: [{ name: "Harvest" }], values: [[4, 5, 6, 7]], formats: [{}], rowGroups: ["Eating", "Cooking", "Eating", ""] };
		const { data: grouped, groups } = withGroups(figure, table, { boxes: "bar" }, "bar", false);
		assert.deepEqual([groups, grouped.series.map((one) => one.name), grouped.values], [2, ["Eating", "Cooking", ""], [[4, null, 6, null], [null, 5, null, null], [null, null, null, 7]]]);
		assert.deepEqual([...hiddenRows(grouped, new Set([0]))], [0, 2]);
		const slots = slotsOf(4, new Set([0, 2]));
		assert.deepEqual([slots.count, [0, 1, 2, 3].map(slots.at), [0, 1, 2, 3].map(slots.isOn)], [2, [0, 0, 1, 1], [false, true, false, true]]);
		const warn = console.warn;
		console.warn = () => {};
		assert.equal(withGroups(figure, table, { boxes: "bar" }, "bar", true).groups, null);
		console.warn = warn;
	},

	"a highlight: a name, a number or a JSON list; a name first, then a translation key, then a number": () => {
		assert.deepEqual([askedOf("North"), askedOf(' ["North", 2] '), askedOf(""), askedOf("Wheat, winter")], [["North"], ["North", "2"], [], ["Wheat, winter"]]);
		const series = [{ name: "North", key: "n" }, { name: "3", key: null }, { name: "East", key: "n-2" }];
		assert.deepEqual(["North", "3", "n-2", "2", "4", "West"].map((one) => seriesOf(one, series)), [0, 1, 2, 1, -1, -1]);
	},

	"with a highlight, the other series are fainter, as long as one that stands out is on": () => {
		assert.deepEqual([...mutedBy(new Set([1]), new Set(), 3)], [0, 2]);
		assert.deepEqual([...mutedBy(new Set([1]), new Set([1]), 3)], []);
		assert.deepEqual([...mutedBy(new Set([0, 1]), new Set([1]), 3)], [2]);
		assert.deepEqual([...mutedBy(new Set(), new Set(), 3)], []);
	},

	"a number on a step line stands for the rows up to its last": () => {
		const table = { values: [[4, 4, 7]] };
		const shown = [text("value|0|0", 0, 0, { row: 0, until: 1, source: { series: 0, row: 0 } }), text("value|0|2", 0, 0, { row: 2 })];
		assert.equal(leavesOut(scene(...shown), table, { off: new Set() }), false);
		assert.equal(leavesOut(scene(shown[1]), table, { off: new Set() }), true);
	},

	"rows next to each other with the same name are one run": () => {
		assert.deepEqual(runsOf(["a", "a", "b", "", "", "a"]).map(({ row, length }) => [row, length]), [[0, 2], [2, 1], [3, 1], [4, 1], [5, 1]]);
	},

	"numbers that line up go to their second place together once one cannot have its first": () => {
		const number = (key, x) => ({ ...text(key, x, 20), class: "tablechart-value", data: { place: "inside" }, places: [{ x, y: 20 }, { x, y: 80 }], lineUp: "inside" });
		const crossing = { xs: [0, 40], tops: [20, 20], gaps: [false, false] };
		const kept = placeNumbers({ ...scene(number("value|0|0", 20), number("value|0|1", 120)), width: 200, height: 100 }, { widthOf: () => 10, line: 10, lines: [crossing] });
		assert.deepEqual(kept.marks.map((mark) => mark.y), [80, 80]);
	},

	"a number of a line inside a column gets its inside colour; one that reaches a column a halo": () => {
		const column = { x: 0, y: 50, width: 40, height: 50, series: 0, row: 0 };
		const [held, reaching, free] = overColumns([text("value|1|0", 20, 70), text("value|1|1", 20, 50), text("value|1|2", 80, 20)], [column], [[{ ink: [255, 255, 255], through: [0, 80, 0] }]], true, () => [10, 10]);
		assert.deepEqual([held.over, held.overInk.ink, held.data.place], [1, [255, 255, 255], "over"]);
		assert.equal(reaching.halo, 1);
		assert.equal(free.style, "");
	},

	"a line over columns: only on a type that mixes, and not for every series": () => {
		const table = (charts) => ({ names: ["a"], series: charts.map((chart) => ({ chart })), values: [], formats: [] });
		const warn = console.warn;
		console.warn = () => {};
		assert.deepEqual([...lineSeriesOf(table([null, "line"]), { mixes: true }, "column")], [1]);
		assert.equal(lineSeriesOf(table([null, "line"]), {}, "bar").size, 0);
		assert.equal(lineSeriesOf(table(["line", "line"]), { mixes: true }, "column").size, 0);
		console.warn = warn;
	},

	"a mark at each name that is shown, from the baseline near the foot, else from a line of its own at the foot": () => {
		const frameOf = (low, bottom) => ({ start: 90, bottom, top: 0, left: 0, right: 50, low, high: 10, at: (value) => 90 - value * 8 });
		const names = [text("name|0", 10, 110, { row: 0 }), text("name|1", 20, 110, { row: 1, opacity: 0 })];
		const ask = { places: [10, 20], foot: 102, edge: 109, across: false, opacity: 1 };
		const marks = rowMarksOf(frameOf(0, 100), names, ask);
		assert.deepEqual(marks.map(({ x1, y1, y2, opacity }) => [x1, y1, y2, opacity]), [[10, 100, 109, 1], [20, 100, 109, 0]]);
		const [foot, mark] = rowMarksOf(frameOf(-5, 90), names, ask);
		assert.deepEqual([foot.key, foot.y1, foot.x2, mark.y1], ["foot", 102, 50, 102]);
	},

	"scale break edges fade in as their bar reaches the cut, across columns, bars and downward totals": () => {
		const cut = (key, y, bar) => ({ ...base, kind: "segment", key, class: "tablechart-break", x1: 0, y1: y + 5, x2: 20, y2: y - 5, cut: { gap: 8, zigzag: false, band: false }, data: { bar }, note: true });
		const from = scene(box("bar|0|0", 200, 0), box("bar|0|1", 200, 0));
		const to = scene(
			box("bar|0|0", 0, 200, { delay: 0, length: 1 }),
			box("bar|0|1", 0, 200, { delay: 0.25, length: 1 }),
			cut("break|0|0", 160, "bar|0|0"),
			cut("break|0|1", 40, "bar|0|1"),
		);
		const [, timed] = notesLast(from, to, "ease-in-out");
		const low = timed.marks.find((mark) => mark.key === "break|0|0");
		const high = timed.marks.find((mark) => mark.key === "break|0|1");
		// Low cut (near baseline y=200) is crossed early; high cut (near top y=0) is crossed late, both before the bar finishes.
		assert.ok(low.delay > 0.2 && low.delay < 0.4, `low delay ${low.delay}`);
		assert.ok(high.delay - 0.25 > 0.65 && high.delay - 0.25 < 0.85, `high delay ${high.delay}`);
		assert.deepEqual([low.length, low.ease], [0.55, "ease-out"]);

		// Horizontal bar growing right from x=0 to x=200, cut at x=50 (entry at x=46, progress 0.23).
		const hBar = { ...base, kind: "box", key: "bar|0|0", x: 0, y: 10, width: 200, height: 20, delay: 0, length: 1, ease: "linear" };
		const hFrom = { ...hBar, width: 0 };
		const hCut = { ...base, kind: "segment", key: "break|0|0", class: "tablechart-break", x1: 45, y1: 10, x2: 55, y2: 30, cut: { gap: 8, zigzag: false, band: false }, data: { bar: "bar|0|0" } };
		assert.ok(Math.abs(cutTiming(hCut, hBar, hFrom, true).delay - 0.23) < 0.01);

		// Downward-growing waterfall closing total: from y=0 height=0 down to y=0 height=200, cut at y=50 (entry at y=46, progress 0.23).
		const downBar = { ...base, kind: "box", key: "bar|0|2", x: 0, y: 0, width: 20, height: 200, delay: 0.5, length: 0.5, ease: "linear" };
		const downFrom = { ...downBar, height: 0 };
		const downCut = cut("break|0|2", 50, "bar|0|2");
		assert.ok(Math.abs(cutTiming(downCut, downBar, downFrom, false).delay - (0.5 + 0.5 * 0.23)) < 0.01);
	},

	"reference lines on a scatter chart go upright on X by default, across on Y with data-axis=\"y\", and average their own axis": () => {
		const scatterData = {
			names: ["Elstar", "Jonagold", "Gala"],
			series: [{}],
			values: [[1.2, 1.05, 1.3]],
			formats: [],
			points: {
				x: [60, 80, 40],
				y: [1.2, 1.0, 1.4],
				titles: { x: "Harvest", y: "Price" },
				formats: { x: { prefix: "", suffix: "", decimals: 0 }, y: { prefix: "€", suffix: "", decimals: 2 } },
			},
		};
		const scatterScene = {
			width: 400,
			height: 250,
			marks: [],
			value: { atOf: () => (value) => value * 2, across: true, atY: (value) => 200 - value * 100 },
		};
		const spec = (asked, yAxis) => ({ asked, byName: false, yAxis, series: null, look: "dashed", classes: "", text: "" });
		const vertical = referencePlace(spec("mean", false), scatterScene, scatterData, ask({ stacked: false }));
		const horizontal = referencePlace(spec("1.5", true), scatterScene, scatterData, ask({ stacked: false }));
		const yMean = referencePlace(spec("mean", true), scatterScene, scatterData, ask({ stacked: false }));
		assert.deepEqual([vertical.value, vertical.at, vertical.upright], [60, 120, true]);
		assert.deepEqual([horizontal.value, horizontal.at, horizontal.upright], [1.5, 50, false]);
		assert.ok(Math.abs(yMean.value - 1.2) < 1e-9 && yMean.upright === false && Math.abs(yMean.at - 80) < 1e-9);
	},

	"reference lines ease in smoothly as shapes settle, staggered per line, with labels following and cover copies in sync": () => {
		const refLine = (key) => ({ ...base, kind: "segment", key, class: "tablechart-reference", x1: 0, y1: 50, x2: 100, y2: 50, note: true });
		const from = scene(box("bar|0|0", 100, 0));
		const to = scene(
			box("bar|0|0", 0, 100, { delay: 0, length: 1 }),
			refLine("reference|0"),
			refLine("reference|0|cover"),
			text("reference-label|0", 90, 40, { note: true }),
			refLine("reference|1"),
			text("reference-label|1", 90, 60, { note: true }),
		);
		const [, timed] = notesLast(from, to, "ease-in-out");
		const of = (key) => timed.marks.find((mark) => mark.key === key);
		assert.deepEqual([of("reference|0").delay, of("reference|0").length, of("reference|0").ease], [0.75, 0.75, "ease-out"]);
		assert.deepEqual([of("reference|0|cover").delay, of("reference|0|cover").length, of("reference|0|cover").ease], [0.75, 0.75, "ease-out"]);
		assert.ok(of("reference-label|0").delay > of("reference|0").delay && of("reference-label|0").ease === "ease-out");
		assert.ok(of("reference|1").delay > of("reference|0").delay && of("reference-label|1").delay > of("reference|1").delay);
	},
};

let failed = 0;

for (const [name, test] of Object.entries(tests)) {
	frames = [];

	try {
		test();
	} catch (error) {
		failed++;
		fail(`${name}\n  ${error.message.split("\n")[0]}`);
	}
}

await vite.close();
if (failed) process.exit(1);
counted(Object.keys(tests).length);
pass(`${Object.keys(tests).length} rules of the engine hold.`);
