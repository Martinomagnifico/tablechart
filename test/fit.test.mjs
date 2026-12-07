// Charts that fit in a box: `data-chart-fit` lowers a chart just enough for its box not to run over, gives the natural height
// back when there is room, keeps the CSS variables of the figure, and keeps the ceiling after a toggle.
//
//   node test/fit.test.mjs          test the current build (run npm run build first)
import { page, run } from "./browser.mjs";

const seasons = `<table><thead><tr><th>Season</th><th>North</th><th>South</th></tr></thead><tbody>
	<tr><th>Spring</th><td>58</td><td>30</td></tr><tr><th>Summer</th><td>72</td><td>44</td></tr>
	<tr><th>Autumn</th><td>70</td><td>41</td></tr><tr><th>Winter</th><td>91</td><td>60</td></tr></tbody></table>`;

const figure = (id, extra = "") => `<figure id="${id}" data-chart="column" data-chart-legend="toggle" ${extra}><figcaption>Apples</figcaption>${seasons}</figure>`;
const text = "<h3>Harvest</h3><p>The orchard in the north picked more apples in every season than the one in the south.</p>";

const style = `body { width: 700px; } .box { width: 600px; margin-bottom: 40px; } .box * { margin-top: 0; }
	.tall-min { --tablechart-min-height: 180px; --tablechart-max-height: 400px; }`;

const body = `
<div class="box" id="small" data-chart-fit style="height: 300px">${text}${figure("one", 'class="tall-min"')}</div>
<div class="box" id="large" data-chart-fit style="height: 800px">${text}${figure("two")}</div>
<div class="box" id="pair" data-chart-fit style="height: 260px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px">${figure("left")}${figure("right", 'data-chart-legend="false"')}</div>
<div class="box" id="fixed" data-chart-fit style="height: 200px">${figure("set", 'style="--tablechart-height: 220px"')}</div>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0 });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
await wait(900);

const box = (id) => document.getElementById(id);
// The height of the plot without the names under it: in the factory the names are in the same drawing, under the baseline.
const plot = (id) => {
	const element = document.querySelector("#" + id + " .tablechart-plot");
	if (!window.TablechartFactory) return Math.round(element.offsetHeight);
	const base = element.querySelector("svg .tablechart-rule").getBoundingClientRect().top;
	return Math.round(base - element.querySelector("svg").getBoundingClientRect().top);
};
const fits = (id) => box(id).scrollHeight <= box(id).clientHeight + 1;
const end = (id) => Math.round(box(id).getBoundingClientRect().bottom - box(id).lastElementChild.getBoundingClientRect().bottom);

const result = {
	small: { fits: fits("small"), plot: plot("one"), end: end("small") },
	large: { plot: plot("two"), natural: Math.round(600 * 0.38) },
	pair: { fits: fits("pair"), plots: [plot("left"), plot("right")] },
	fixed: plot("set"),
	variables: [getComputedStyle(box("small").querySelector("figure")).getPropertyValue("--tablechart-min-height").trim(), box("small").querySelector("figure").style.getPropertyValue("--tablechart-min-height") + box("small").querySelector("figure").style.getPropertyValue("--tablechart-max-height")],
};

// A toggle keeps the ceiling.
document.querySelector("#one :is([role=button], .tablechart-legend button)").click();
await wait(900);
result.toggled = { fits: fits("small"), plot: plot("one") };
document.querySelector("#one :is([role=button], .tablechart-legend button)").click();
await wait(600);

// More room gives the natural height back; less room lowers the chart again.
box("small").style.height = "900px";
await wait(400);
result.grown = plot("one");
box("small").style.height = "300px";
await wait(400);
result.shrunk = { fits: fits("small"), plot: plot("one") };

window.done = result;
`;

const result = await run(page(body, script, style), { port: 4637, cdpPort: 9637 });

const failures = [];
const check = (ok, text) => ok || failures.push(text);
const near = (a, b, margin = 2) => Math.abs(a - b) <= margin;

check(result.small.fits && result.small.end <= 2, `A chart in a box of 300px does not end at the bottom of the box: ${JSON.stringify(result.small)}.`);
check(result.small.plot < 180, `The ceiling does not win over the minimum: ${JSON.stringify(result.small)}.`);
check(near(result.large.plot, result.large.natural), `A chart with room does not keep its natural height: ${JSON.stringify(result.large)}.`);
check(result.pair.fits && near(result.pair.plots[0], result.pair.plots[1]), `Charts next to each other do not get one ceiling: ${JSON.stringify(result.pair)}.`);
check(near(result.fixed, 220), `A chart with --tablechart-height got a ceiling: ${result.fixed}.`);
check(result.variables[0] === "180px" && result.variables[1] === "", `The CSS variables of the figure changed: ${result.variables}.`);
check(result.toggled.fits && near(result.toggled.plot, result.small.plot), `A toggle loses the ceiling: ${JSON.stringify(result.toggled)}.`);
check(result.grown > result.small.plot + 20, `A box with more room does not give the natural height back: ${result.grown}.`);
check(result.shrunk.fits && near(result.shrunk.plot, result.small.plot), `A box with less room again does not fit: ${JSON.stringify(result.shrunk)}.`);

if (failures.length) {
	for (const failure of failures) console.error(`✗ ${failure}`);
	process.exit(1);
}
console.log("✓ Charts in a box with data-chart-fit get lower just enough to fit, get their natural height back with room, and keep the ceiling after a toggle.");
