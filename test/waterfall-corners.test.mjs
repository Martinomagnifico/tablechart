// Rounded waterfalls: a step off the baseline is round on every side, a side on the baseline is square, the connectors reach the
// straight sides, and a connector grows from its column only once that column is done.
//
//   npm run test:waterfall-corners            test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { counted, fail, pass } from "./report.mjs";

const look = "width: 600px; --tablechart-corner-radius: 6px";
const steps = `<table><tbody><tr data-kind="total"><th>Picked</th><td>74.5</td></tr><tr><th>Windfalls</th><td>28.2</td></tr><tr><th>Bruised</th><td>-16.1</td></tr><tr data-kind="total"><th>Pressed</th><td>86.6</td></tr></tbody></table>`;
const toZero = `<table><tbody><tr><th>Start</th><td>20</td></tr><tr><th>Up</th><td>15</td></tr><tr><th>Down</th><td>-35</td></tr></tbody></table>`;

const body = [
	`<figure id="build" data-chart="waterfall" style="${look}">${steps}</figure>`,
	`<figure id="round" data-chart="waterfall" style="${look}">${steps}</figure>`,
	`<figure id="square" data-chart="waterfall" style="${look}; --tablechart-waterfall-radius: 0">${steps}</figure>`,
	`<figure id="border" data-chart="waterfall" style="${look}; --tablechart-up-color: #e8e2d8; --tablechart-down-color: #e8e2d8; --tablechart-total-color: #e8e2d8">${steps}</figure>`,
	`<figure id="zero" data-chart="waterfall" style="${look}">${toZero}</figure>`,
].join("");

const script = `
import { init } from "/tablechart.mjs";
const built = document.querySelector("#build");
const boxes = (figure, selector) => [...figure.querySelectorAll(selector)].map((one) => ({ one, box: one.getBBox() })).sort((a, b) => a.box.x - b.box.x);
const frames = [];
const watch = () => {
	const bars = boxes(built, ".tablechart-bar").map(({ box }) => box.height);
	const lines = boxes(built, ".tablechart-connector").map(({ one, box }) => ({ width: box.width, y: box.y, shown: Number(getComputedStyle(one).opacity) > 0 }));
	frames.push({ bars, lines });
	if (frames.length < 400) requestAnimationFrame(watch);
};
requestAnimationFrame(watch);
await init({ threshold: 0, animate: false, selector: "figure:not(#build)" });
await init({ threshold: 0, selector: "#build" });
const wait = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await wait(240);

const of = (id) => {
	const figure = document.getElementById(id);
	const bars = boxes(figure, ".tablechart-bar").map(({ one, box }) => ({ arcs: (one.getAttribute("d").match(/A(?!0,0 )/g) ?? []).length, closed: /Z$/.test(one.getAttribute("d")), clip: getComputedStyle(one).clipPath, stroke: getComputedStyle(one).stroke, left: box.x, right: box.x + box.width, top: box.y }));
	const lines = boxes(figure, ".tablechart-connector").map(({ box }) => ({ from: box.x, to: box.x + box.width }));
	return { bars, lines };
};
window.done = { round: of("round"), square: of("square"), border: of("border"), zero: of("zero"), frames };
`;

const result = await run(page(body, script), { port: 4629, cdpPort: 9629 });
const failures = [];
const close = (a, b) => Math.abs(a - b) < 0.6;

// Picked and Pressed are totals on the baseline; Windfalls and Bruised float.
const { round, square, border, zero } = result;
const arcs = (chart) => chart.bars.map((bar) => bar.arcs).join(" ");
if (arcs(round) !== "2 4 4 2") failures.push(`Round corners per part are ${arcs(round)}, not 2 4 4 2.`);
if (!round.bars[1].closed || !round.bars[2].closed) failures.push("A step off the baseline has no border on every side.");
if (arcs(square) !== "2 0 0 2") failures.push(`With --tablechart-waterfall-radius: 0, round corners per part are ${arcs(square)}, not 2 0 0 2.`);
if (arcs(zero) !== "2 4 2") failures.push(`With a step that ends on the baseline, round corners per part are ${arcs(zero)}, not 2 4 2.`);

// A bordered step off the baseline is cut off at four round corners.
const floatClip = border.bars[1]?.clip.match(/round ([^)]*?)\)?\s*fill-box/)?.[1]?.trim();
if (border.bars[1]?.stroke === "none") failures.push("The light step has no border, so this tests nothing.");
if (floatClip !== "6px") failures.push(`The border of a step off the baseline is cut off at "${border.bars[1]?.clip}", not at four round corners.`);

// Each connector goes from the straight side of a column to the straight side of the next.
round.lines.forEach((line, index) => {
	const [before, after] = [round.bars[index], round.bars[index + 1]];
	if (!close(line.from, before.right - 6) || !close(line.to, after.left + 6)) failures.push(`Connector ${index + 1} goes from ${line.from} to ${line.to}, not from ${before.right - 6} to ${after.left + 6}.`);
});

// In the build, a connector shows only once the column before it is done, and it stays at one height.
const frames = result.frames;
const last = frames.at(-1);
if (!last.lines.length || !frames.some((frame) => frame.lines.filter((line) => line.shown).length < last.lines.length)) failures.push("The build was over before it was watched, so this tests nothing.");
last.lines.forEach((_line, index) => {
	const seen = frames.filter((frame) => frame.lines[index]?.shown && frame.lines[index].width > 0.5);
	const early = seen.find((frame) => Math.abs(frame.bars[index] - last.bars[index]) > 0.5);
	if (early) failures.push(`Connector ${index + 1} shows while the column before it is ${early.bars[index]} high, not ${last.bars[index]}.`);
	const heights = new Set(seen.map((frame) => Math.round(frame.lines[index].y)));
	if (heights.size > 1) failures.push(`Connector ${index + 1} moves as it grows: ${[...heights].join(", ")}.`);
});

counted(7);
if (failures.length) {
	for (const failure of failures) fail(failure);
	process.exit(1);
}
pass("On a waterfall, a step off the baseline is round on every side, and a connector reaches the straight sides once its column is done.");
