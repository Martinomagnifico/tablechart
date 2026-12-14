// A chart that fits in its figure: with `data-chart-fit` on a figure that has a height from CSS, the chart gets smaller, as a photo,
// just enough not to run over: less wide and less high, with its shape, in the middle. It gets its natural size back when there is
// room, keeps the CSS variables of the figure, and keeps its size after a toggle.
//
//   node test/fit.test.mjs          test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const seasons = `<table><thead><tr><th>Season</th><th>North</th><th>South</th></tr></thead><tbody>
	<tr><th>Spring</th><td>58</td><td>30</td></tr><tr><th>Summer</th><td>72</td><td>44</td></tr>
	<tr><th>Autumn</th><td>70</td><td>41</td></tr><tr><th>Winter</th><td>91</td><td>60</td></tr></tbody></table>`;

const figure = (id, extra = "") => `<figure id="${id}" data-chart="column" data-chart-legend="toggle" data-chart-fit ${extra}><figcaption>Apples</figcaption>${seasons}</figure>`;
const text = "<h3>Harvest</h3><p>The orchard in the north picked more apples in every season than the one in the south.</p>";

const barRows = (count) => Array.from({ length: count }, (_, index) => `<tr><th>Item ${index + 1}</th><td>${20 + ((index * 17) % 80)}</td></tr>`).join("");
const barTable = (count) => `<table><thead><tr><th>Item</th><th>Score</th></tr></thead><tbody>${barRows(count)}</tbody></table>`;
const divergingTable = `<table><thead><tr><th>Topic</th><th data-side="left">Disagree</th><th data-side="middle">Neutral</th><th data-side="right">Agree</th></tr></thead><tbody>
	${Array.from({ length: 8 }, (_, index) => `<tr><th>Question ${index + 1}</th><td>${15 + index * 2}</td><td>20</td><td>${65 - index * 2}</td></tr>`).join("")}
</tbody></table>`;

const style = `body { width: 700px; } .box { display: flex; flex-direction: column; width: 600px; margin-bottom: 40px; } .box * { margin-top: 0; }
	.box > figure { flex: 1; min-height: 0; } #pair > figure { height: 100%; }
	.tall-min { --tablechart-min-height: 180px; --tablechart-max-height: 400px; }`;

const body = `
<div class="box" id="small" style="height: 300px">${text}${figure("one", 'class="tall-min"')}</div>
<div class="box" id="large" style="height: 800px">${text}${figure("two")}</div>
<div class="box" id="pair" style="height: 260px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px">${figure("left")}${figure("right", 'data-chart-legend="false"')}</div>
<div class="box" id="fixed" style="height: 200px">${figure("set", 'style="--tablechart-height: 220px"')}</div>
<div class="box" id="bars-box" style="height: 300px"><figure id="bars" data-chart="bar" data-chart-animate="false" data-chart-fit><figcaption>30 rows</figcaption>${barTable(30)}</figure></div>
<div class="box" id="div-box" style="height: 240px"><figure id="div" data-chart="diverging" data-chart-animate="false" data-chart-fit><figcaption>Survey</figcaption>${divergingTable}</figure></div>
<div class="box" id="huge-box" style="height: 200px"><figure id="huge" data-chart="bar" data-chart-animate="false" data-chart-fit><figcaption>80 rows</figcaption>${barTable(80)}</figure></div>`;

const script = `
import { addType, init } from "/tablechart.mjs";
import { diverging } from "/tablechart-additional-types.mjs";
addType("diverging", diverging);
await init({ threshold: 0 });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
await wait(900);

const box = (id) => document.getElementById(id);
// The height of the plot without the names under it, which are in the same drawing, under the baseline.
const plot = (id) => {
	const element = document.querySelector("#" + id + " .tablechart-plot");
	const base = element.querySelector("svg .tablechart-rule").getBoundingClientRect().top;
	return Math.round(base - element.querySelector("svg").getBoundingClientRect().top);
};
// The width of a plot, how far it is from the middle of its figure, and its height for each pixel of its width.
const shape = (id) => {
	const figure = document.getElementById(id);
	const element = figure.querySelector(".tablechart-plot");
	const own = element.getBoundingClientRect();
	const around = figure.getBoundingClientRect();
	const caption = Math.round(figure.querySelector("figcaption").getBoundingClientRect().left - around.left);
	return { width: Math.round(own.width), offCentre: Math.round(own.left - around.left - (around.right - own.right)), aspect: plot(id) / element.clientWidth, caption };
};
const fits = (id) => box(id).scrollHeight <= box(id).clientHeight + 1;
const end = (id) => Math.round(box(id).getBoundingClientRect().bottom - box(id).lastElementChild.getBoundingClientRect().bottom);

const barStats = (boxId, figId) => {
	const fig = document.getElementById(figId);
	const svg = fig.querySelector(".tablechart-plot svg");
	const firstBar = svg.querySelector(".tablechart-bar");
	const barHeight = firstBar ? firstBar.getBoundingClientRect().height : 0;
	const shownValues = [...fig.querySelectorAll(".tablechart-value:not(.tablechart-probe)")].filter((node) => !node.hasAttribute("data-hidden") && getComputedStyle(node).opacity !== "0").length;
	const shownNames = [...fig.querySelectorAll(".tablechart-name:not(.tablechart-probe)")].filter((node) => !node.hasAttribute("data-hidden") && getComputedStyle(node).opacity !== "0").length;
	const firstName = fig.querySelector(".tablechart-name:not(.tablechart-probe)");
	return {
		fits: fits(boxId),
		width: Math.round(fig.querySelector(".tablechart-plot").getBoundingClientRect().width),
		height: Math.round(svg.getBoundingClientRect().height),
		barHeight: Math.round(barHeight * 10) / 10,
		shownValues,
		shownNames,
		nameScale: firstName ? Number(firstName.style.getPropertyValue("--_text-size") || 1) : 1,
		leftOut: fig.hasAttribute("data-left-out"),
	};
};

const result = {
	small: { fits: fits("small"), plot: plot("one"), end: end("small"), ...shape("one") },
	large: { plot: plot("two"), natural: Math.round(600 * 0.38), ...shape("two") },
	pair: { fits: fits("pair"), plots: [plot("left"), plot("right")] },
	fixed: plot("set"),
	variables: [getComputedStyle(box("small").querySelector("figure")).getPropertyValue("--tablechart-min-height").trim(), box("small").querySelector("figure").style.getPropertyValue("--tablechart-min-height") + box("small").querySelector("figure").style.getPropertyValue("--tablechart-max-height")],
	bars: barStats("bars-box", "bars"),
	diverging: barStats("div-box", "div"),
	huge: barStats("huge-box", "huge"),
};

// A toggle keeps the ceiling.
document.querySelector("#one :is([role=button], .tablechart-legend button)").click();
await wait(900);
result.toggled = { fits: fits("small"), plot: plot("one") };
document.querySelector("#one :is([role=button], .tablechart-legend button)").click();
await wait(600);

// More room gives the natural height back; less room lowers the chart again.
box("small").style.height = "900px";
box("bars-box").style.height = "1200px";
await wait(400);
result.grown = plot("one");
result.grownWidth = shape("one").width;
result.barsGrown = barStats("bars-box", "bars");
box("small").style.height = "300px";
await wait(400);
result.shrunk = { fits: fits("small"), plot: plot("one") };

window.done = result;
`;

const result = await run(page(body, script, style), { port: 4637, cdpPort: 9637 });

const failures = [];
const check = checkerOf(failures);
const near = (a, b, margin = 2) => Math.abs(a - b) <= margin;

check(result.small.fits && result.small.end <= 2, `A chart in a box of 300px does not end at the bottom of the box: ${JSON.stringify(result.small)}.`);
check(result.small.width < 560 && Math.abs(result.small.offCentre) <= 2, `A chart that is too high does not get less wide, in the middle: ${JSON.stringify(result.small)}.`);
check(result.small.caption === 0, `The title of a chart that gets smaller does not stay at the start of the figure: ${result.small.caption}px in.`);
check(near(result.small.aspect, result.large.aspect, 0.02), `A chart that gets smaller does not keep its aspect: ${result.small.aspect.toFixed(3)}, not ${result.large.aspect.toFixed(3)}.`);
check(result.large.width === 600, `A chart with room does not keep its width: ${result.large.width}.`);
check(result.small.plot < 180, `The ceiling does not win over the minimum: ${JSON.stringify(result.small)}.`);
check(near(result.large.plot, result.large.natural), `A chart with room does not keep its natural height: ${JSON.stringify(result.large)}.`);
check(result.pair.fits, `Two charts next to each other do not fit: ${JSON.stringify(result.pair)}.`);
check(near(result.fixed, 220), `A chart with --tablechart-height got a ceiling: ${result.fixed}.`);
check(result.variables[0] === "180px" && result.variables[1] === "", `The CSS variables of the figure changed: ${result.variables}.`);
check(result.toggled.fits && near(result.toggled.plot, result.small.plot), `A toggle loses the ceiling: ${JSON.stringify(result.toggled)}.`);
check(result.grown > result.small.plot + 20 && result.grownWidth === 600, `A box with more room does not give the natural size back: ${result.grown}, ${result.grownWidth}px wide.`);
check(result.shrunk.fits && near(result.shrunk.plot, result.small.plot), `A box with less room again does not fit: ${JSON.stringify(result.shrunk)}.`);
check(result.bars.fits && result.bars.width === 600 && result.bars.barHeight >= 3.9, `A 30-row bar chart should fit in 300px at full width with readable bars: ${JSON.stringify(result.bars)}.`);
check(result.bars.shownValues > 0 && result.bars.shownValues < 30 && result.bars.leftOut, `A tight 30-row bar chart should leave out overlapping values and enable the auto-tooltip: ${JSON.stringify(result.bars)}.`);
check(result.bars.nameScale < 1 && result.bars.shownNames > 0 && result.bars.shownNames < 30, `A tight 30-row bar chart should shrink and thin category names: ${JSON.stringify(result.bars)}.`);
check(result.barsGrown.height > result.bars.height + 100 && result.barsGrown.shownNames === 30 && result.barsGrown.nameScale === 1, `Growing the bar box should restore natural height and full names: ${JSON.stringify(result.barsGrown)}.`);
check(result.diverging.fits && result.diverging.width === 600 && result.diverging.barHeight >= 4, `An 8-row diverging chart should fit in 240px at full width: ${JSON.stringify(result.diverging)}.`);
check(!result.huge.fits && result.huge.barHeight >= 3.9, `An 80-row bar chart in 200px should stop thinning at ~4px and overflow rather than becoming unreadable: ${JSON.stringify(result.huge)}.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A chart with data-chart-fit gets smaller in its figure with its shape, as a photo, just enough to fit, gets its natural size back with room, and keeps its size after a toggle.");
