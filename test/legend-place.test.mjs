// The place of the legend: at the top, before the plot; inside the plot, in a free corner that a toggle keeps; and under the chart
// if no corner is free, such as on a column chart whose columns all reach the top.
//
//   node test/legend-place.test.mjs          test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const lines = `<table><thead><tr><th>Year</th><th>North</th><th>South</th><th>East</th></tr></thead><tbody>
	<tr><th>2016</th><td>41</td><td>30</td><td>22</td></tr><tr><th>2019</th><td>58</td><td>39</td><td>35</td></tr>
	<tr><th>2022</th><td>77</td><td>52</td><td>41</td></tr><tr><th>2025</th><td>105</td><td>61</td><td>70</td></tr></tbody></table>`;

const full = `<table><thead><tr><th>Team</th><th>Sources</th><th data-group>Department</th></tr></thead><tbody>
	<tr><th>A</th><td>100</td><td>North</td></tr><tr><th>B</th><td>96</td><td>South</td></tr><tr><th>C</th><td>98</td><td>North</td></tr>
	<tr><th>D</th><td>97</td><td>South</td></tr><tr><th>E</th><td>99</td><td>North</td></tr></tbody></table>`;

// A line that starts high: the legend is top right, and turning it off would free the top left; and lines that take every corner.
const years = ["2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025"];
const lineTable = (rows) =>
	`<table><thead><tr><th>Year</th><th>North</th><th>South</th><th>East</th></tr></thead><tbody>${years.map((year, index) => `<tr><th>${year}</th>${rows.map((row) => `<td>${row[index]}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const falls = lineTable([[150, 140, 128, 115, 100, 90, 80, 72, 66, 60], [30, 33, 36, 39, 43, 47, 52, 55, 58, 61], [22, 26, 31, 35, 37, 39, 41, 50, 60, 70]]);
const valley = lineTable([[140, 118, 96, 84, 78, 80, 92, 110, 128, 145], [60, 64, 70, 72, 68, 66, 70, 74, 70, 66], [18, 26, 38, 50, 56, 52, 44, 32, 24, 16]]);

const body = `
<figure id="top" data-chart="line" data-chart-legend data-chart-legend-place="top"><figcaption>Top</figcaption>${lines}</figure>
<figure id="inside" data-chart="line" data-chart-legend="toggle" data-chart-legend-place="inside" data-chart-tooltip="true">${lines}</figure>
<figure id="full" data-chart="column" data-chart-legend-place="inside">${full}</figure>
<figure id="falls" data-chart="line" data-chart-legend="toggle" data-chart-legend-place="inside" data-chart-values="last" style="width: 800px">${falls}</figure>
<figure id="valley" data-chart="line" data-chart-legend="toggle" data-chart-legend-place="inside" data-chart-values="last" style="width: 800px">${valley}</figure>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0 });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
const settle = () => new Promise((ok) => setTimeout(ok, 900));
await settle();

const legendOf = (id) => document.querySelector("#" + id + " .tablechart-legend");
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const inside = document.getElementById("inside");

// The legend touches no number of the chart.
const clear = () => {
	const box = legendOf("inside").getBoundingClientRect();
	return [...inside.querySelectorAll(".tablechart-value")].filter((value) => value.offsetWidth && overlap(box, value.getBoundingClientRect())).length === 0;
};

const top = legendOf("top");
const before = { parent: legendOf("inside").parentElement.className, corner: legendOf("inside").dataset.corner, clear: clear() };

// A click on a name in the legend turns its series off, and opens no tooltip.
legendOf("inside").querySelector(":is([role=button], button)").click();
await settle();
const tips = [...document.querySelectorAll("[class*=tablechart-tip]")].filter((tip) => tip.offsetParent).length;

// A toggle keeps the legend where it was, also if its corner would be taken (with the old scale) or another corner is free.
const spot = (id) => legendOf(id).dataset.corner ?? "below";
const kept = {};
for (const id of ["falls", "valley"]) {
	const was = spot(id);
	legendOf(id).querySelector(":is([role=button], button)").click();
	await settle();
	kept[id] = [was, spot(id)];
}

window.done = {
	kept,
	top: [top.dataset.place, top.nextElementSibling?.classList.contains("tablechart-plot")],
	before,
	after: { corner: legendOf("inside")?.dataset.corner, clear: clear() },
	tips,
	full: [legendOf("full").parentElement.id, legendOf("full").dataset.place ?? "below"],
};
`;

const result = await run(page(body, script), { port: 4624, cdpPort: 9624 });

const failures = [];
const check = checkerOf(failures);

check(result.top[0] === "top" && result.top[1], `The legend at the top is not before the plot: ${result.top}.`);
check(result.before.parent.includes("tablechart-plot") && result.before.corner === "top left", `The legend is not inside the plot, top left: ${JSON.stringify(result.before)}.`);
check(result.before.clear && result.after.clear, "The legend inside the plot covers a number.");
check(result.after.corner === result.before.corner, `A toggle moves the legend from ${result.before.corner} to ${result.after.corner}, while its corner is free.`);
check(result.tips === 0, "A click on a name in the legend inside the plot opens the tooltip.");
check(result.full[0] === "full" && result.full[1] === "below", `With no free corner, the legend is not under the chart: ${result.full}.`);

check(result.kept.falls[0] === "top right" && result.kept.falls[1] === "top right", `A toggle moves the legend from its corner: ${result.kept.falls}.`);
check(result.kept.valley[0] === "below" && result.kept.valley[1] === "below", `A toggle moves the legend from under the chart into it: ${result.kept.valley}.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("The legend goes at the top, or inside the plot in a free corner, or under the chart if no corner is free; a toggle keeps it where it is.");
