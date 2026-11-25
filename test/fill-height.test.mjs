// `--tablechart-height: fill`: a figure with a height from CSS is filled by its chart, also after the box changes or with a scale;
// a figure without one keeps the aspect, and rows that need more room get it.
//
//   node test/fill-height.test.mjs          test the current build (run npm run build first)
import { page, run } from "./browser.mjs";

const seasons = `<table><thead><tr><th>Season</th><th>North</th><th>South</th></tr></thead><tbody>
	<tr><th>Spring</th><td>58</td><td>30</td></tr><tr><th>Summer</th><td>72</td><td>44</td></tr>
	<tr><th>Autumn</th><td>70</td><td>41</td></tr><tr><th>Winter</th><td>91</td><td>60</td></tr></tbody></table>`;

const many = `<table><tbody>${Array.from({ length: 30 }, (_, index) => `<tr><th>Row ${index}</th><td>${index + 5}</td></tr>`).join("")}</tbody></table>`;

const figure = (id, kind, extra = "", table = seasons) =>
	`<figure id="${id}" class="fill" data-chart="${kind}" data-chart-legend ${extra}><figcaption>Apples</figcaption>${table}</figure>`;

const style = `body { width: 700px; } .box { width: 600px; height: 400px; margin-bottom: 20px; } .box figure { height: 100%; margin: 0; }
	.fill { --tablechart-height: fill; }`;

const body = `
<div class="box" id="column-box">${figure("column", "column")}</div>
<div class="box" style="height: 250px">${figure("line", "line", 'data-chart-legend-place="top"')}</div>
<div class="box" style="height: 150px">${figure("bars", "bar", "", many)}</div>
<div style="width: 600px">${figure("auto", "column")}</div>
<div class="box" style="transform: scale(0.5); transform-origin: 0 0">${figure("scaled", "column")}</div>
<div data-chart-group style="display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 280px; width: 600px">
	${figure("left", "column")}<figure id="right" class="fill" data-chart="line">${seasons}</figure></div>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0 });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
await wait(900);

const measure = (id) => {
	const figure = document.getElementById(id);
	return { figure: figure.offsetHeight, content: figure.scrollHeight, plot: figure.querySelector("svg").getBoundingClientRect().height };
};

const before = Object.fromEntries(["column", "line", "bars", "auto", "scaled"].map((id) => [id, measure(id)]));
document.getElementById("column-box").style.height = "300px";
await wait(300);

const baseline = (id) => document.querySelector("#" + id + " .tablechart-plot").getBoundingClientRect().bottom;
window.done = { before, lower: measure("column"), group: [baseline("left"), baseline("right")] };
`;

const result = await run(page(body, script, style), { port: 4633, cdpPort: 9633 });

const failures = [];
const check = (ok, text) => ok || failures.push(text);
const fits = (one, height) => one.figure === height && Math.abs(one.content - height) <= 1;

check(fits(result.before.column, 400), `A column chart does not fill its box of 400px: ${JSON.stringify(result.before.column)}.`);
check(fits(result.before.line, 250), `A line chart with its legend at the top does not fill its box of 250px: ${JSON.stringify(result.before.line)}.`);
check(fits(result.lower, 300), `After its box gets lower, a chart does not fill it again: ${JSON.stringify(result.lower)}.`);
check(result.before.bars.content > 600, `A bar chart with 30 rows does not get the room its rows need: ${JSON.stringify(result.before.bars)}.`);
check(Math.abs(result.before.auto.plot - 600 * 0.38) <= 1, `A figure without a height from CSS does not keep its aspect: ${JSON.stringify(result.before.auto)}.`);
check(Math.abs(result.before.scaled.plot * 2 - result.before.column.plot) <= 1, `A scaled chart does not fill its box: ${JSON.stringify(result.before.scaled)}.`);

check(Math.abs(result.group[0] - result.group[1]) < 0.5, `In a group, the baselines of two charts with fill do not line up: ${result.group}.`);

if (failures.length) {
	for (const failure of failures) console.error(`✗ ${failure}`);
	process.exit(1);
}
console.log("✓ A chart with --tablechart-height: fill fills the height of its figure, also after a change or with a scale, and keeps its aspect without one; in a group, the baselines line up.");
