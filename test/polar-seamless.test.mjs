// Wedges of a polar column chart that touch: a light fill as an area, a line on each outer edge, and a line along each step.
//
//   node test/polar-seamless.test.mjs          test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const rows = [["N", 3, 2], ["E", 5, 1], ["S", 2, 4], ["W", 4, 3]];
const table = `<table><thead><tr><th>Wind</th><th>Calm</th><th>Strong</th></tr></thead><tbody>${rows.map(([name, ...values]) => `<tr><th>${name}</th>${values.map((value) => `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const body = `
<style>
	figure { width: 400px; }
	.seamless { --tablechart-polar-fill: 1; }
</style>
<figure id="gaps" data-chart="column" data-chart-polar data-chart-stack>${table}</figure>
<figure id="stacked" class="seamless" data-chart="column" data-chart-polar data-chart-stack>${table}</figure>
<figure id="side" class="seamless" data-chart="column" data-chart-polar>${table}</figure>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0, animate: false });
await new Promise((ok) => setTimeout(ok, 600));
const of = (id) => {
	const figure = document.getElementById(id);
	const wedge = figure.querySelector(".tablechart-bar");
	return {
		edges: figure.querySelectorAll(".tablechart-bar-edge").length,
		steps: figure.querySelectorAll(".tablechart-bar-step").length,
		fillOpacity: Number(getComputedStyle(wedge).fillOpacity),
	};
};
window.done = Object.fromEntries(["gaps", "stacked", "side"].map((id) => [id, of(id)]));
`;

const result = await run(page(body, script), { port: 4654, cdpPort: 9654 });

const failures = [];
const check = checkerOf(failures);
const { gaps, stacked, side } = result;

check(gaps.edges === 0 && gaps.steps === 0 && gaps.fillOpacity === 1, `Wedges with gaps changed: ${JSON.stringify(gaps)}.`);
check(Math.abs(stacked.fillOpacity - 0.5) < 0.001, `Wedges that touch have a fill opacity of ${stacked.fillOpacity}, not 0.5.`);
check(stacked.edges === 8, `Stacked wedges that touch have ${stacked.edges} edges, not 8.`);
check(stacked.steps === 8, `Stacked wedges that touch have ${stacked.steps} steps, not 8.`);
check(side.edges === 8 && side.steps === 0, `Wedges side by side have ${side.edges} edges and ${side.steps} steps, not 8 and 0.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("Polar wedges that touch get a light fill, a line on each outer edge and, when they are next to each other, a line along each step.");
