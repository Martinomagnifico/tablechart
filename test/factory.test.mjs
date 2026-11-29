// The engine of the factory without a browser: how marks blend, where values rest, the paths, and the driver on a clock of its own.
//
//   node test/factory.test.mjs
import assert from "node:assert/strict";
import { createServer } from "vite";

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
const { blend, sameMark } = await vite.ssrLoadModule("/src/factory/engine/blend.ts");
const { mover } = await vite.ssrLoadModule("/src/factory/engine/mover.ts");
const { stagger } = await vite.ssrLoadModule("/src/factory/engine/stagger.ts");
const { levelsOf, reachOf } = await vite.ssrLoadModule("/src/factory/data.ts");
const { runPath, arcPath } = await vite.ssrLoadModule("/src/factory/render/paths.ts");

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
	"a line can be further along at one row than at another": () => {
		const halfway = blend(run("a", [0, 0]), run("a", [10, 10]), (row) => (row ? 1 : 0.5));
		assert.deepEqual(halfway.tops, [5, 10]);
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
		const arc = (start, length) => ({ ...base, kind: "arc", key: "a", cx: 0, cy: 0, inner: 5, outer: 10, start, length });
		const halfway = blend(arc(0, 1), arc(1, 2), 0.5);
		assert.deepEqual([halfway.start, halfway.length], [0.5, 1.5]);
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
	"a slice without length has no path": () => assert.equal(arcPath({ cx: 0, cy: 0, inner: 5, outer: 10, start: 0, length: 0 }), ""),
	"a whole ring is two halves": () => assert.equal(arcPath({ cx: 0, cy: 0, inner: 5, outer: 10, start: 0, length: 2 * Math.PI }).split("Z").length - 1, 2),

	// The stagger.
	"a stagger delays each row, and each row of a line": () => {
		const staggered = stagger(scene(box("a", 0, 1, { row: 2 }), run("b", [0, 0, 0])), 0.1);
		assert.equal(staggered.marks[0].delay, 0.2);
		assert.deepEqual(staggered.marks[1].rowDelays, [0, 0.1, 0.2]);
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
};

let failed = 0;

for (const [name, test] of Object.entries(tests)) {
	frames = [];

	try {
		test();
	} catch (error) {
		failed++;
		console.error(`✗ ${name}\n  ${error.message.split("\n")[0]}`);
	}
}

await vite.close();
if (failed) process.exit(1);
console.log(`✓ ${Object.keys(tests).length} rules of the factory engine hold.`);
