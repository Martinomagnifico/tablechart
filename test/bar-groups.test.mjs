// A bar chart with a column with `data-group`: each bar in the colour of its group, the groups in the legend, the group column not a
// series, and a toggle that turns a group off so the other bars close up. A stacked chart ignores the group column.
//
//   npm run test:bar-groups                  test the current build (run npm run build first)
import { page, run } from "./browser.mjs";

const table = `<table>
	<thead><tr><th>Team</th><th>Sources</th><th data-group>Department</th></tr></thead>
	<tbody>
		<tr><th>Client Cluster with a long name</th><td>20.3</td><td>DIA</td></tr>
		<tr><th>IMTA Support</th><td>21.0</td><td>ITP&amp;S</td></tr>
		<tr><th>Strada</th><td>10.3</td><td>Data Mgmt</td></tr>
		<tr><th>Atlas</th><td>14.8</td><td>DIA</td></tr>
		<tr><th>Solo</th><td>8.0</td><td></td></tr>
	</tbody>
</table>`;

const body = `
<figure id="chart" data-chart="bar" data-chart-legend="toggle">${table}<div class="chart-annotations"><span data-annotation="reference" data-value="14.88">Mean[ of all]: 14.9</span><span data-annotation="reference" data-value="mean">Mean[ of current]: {value}</span></div></figure>
<figure id="stacked" data-chart="bar" data-chart-stack>${table}</figure>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0 });
const figure = document.getElementById("chart");
const settle = () => new Promise((ok) => setTimeout(ok, 800));
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
const until = async (test) => { for (let i = 0; i < 600 && !test(); i++) await frames(1); return test(); };
await until(() => figure.classList.contains("is-built"));

// What is shown: a mark that is gone has data-ghost in the published library, and data-hidden in the factory. In the factory a bar
// of a group has its group as its series; a bar without a group a series after the groups. Its names are in the layer of texts.
const shown = (element) => !element.hidden && !element.hasAttribute("data-ghost") && !element.hasAttribute("data-hidden") && !element.classList.contains("tablechart-probe");
const groupCount = (chart) => chart.querySelectorAll(".tablechart-legend :is(.tablechart-name, button)").length;
const groupOfBar = (chart, bar) => bar.dataset.groupIndex ?? (chart.querySelector(".tablechart-legend button") && Number(bar.dataset.series) <= groupCount(chart) ? bar.dataset.series : "-");
// The text of a label as it is seen: in the factory, the text in brackets is still there, closed to no width.
const seen = (badge) => [...badge.childNodes].filter((part) => !(part instanceof Element && part.classList.contains("tablechart-bracket") && part.getBoundingClientRect().width < 0.5)).map((part) => part.textContent).join("").trim();
const read = (chart) => ({
	bars: [...chart.querySelectorAll("rect.tablechart-bar")].filter(shown).sort((first, second) => Number(first.getAttribute("y")) - Number(second.getAttribute("y"))).map((bar) => groupOfBar(chart, bar) + ":" + getComputedStyle(bar).fill),
	values: [...chart.querySelectorAll(".tablechart-value")].filter(shown).length,
	names: [...chart.querySelectorAll(".tablechart-categories > *, .tablechart-values .tablechart-name")].filter(shown).map((name) => name.textContent),
	legend: [...chart.querySelectorAll(".tablechart-legend :is(.tablechart-name, button)")].map((name) => name.textContent.trim() + ":" + (name.getAttribute("aria-pressed") ?? "-")),
	rows: chart.querySelectorAll("tbody tr").length,
	start: Number([...chart.querySelectorAll("rect.tablechart-bar")].find(shown)?.getAttribute("x")),
	labels: [...chart.querySelectorAll(".tablechart-badge")].filter(shown).map((badge) => (badge.querySelector(".tablechart-bracket") ? seen(badge) : badge.innerText)).sort().join(" | "),
	lines: chart.querySelectorAll(".tablechart-reference:not([data-kind]):not([data-gap]):not([data-joined])").length,
});

const before = read(figure);
const group = (name) => [...figure.querySelectorAll(".tablechart-legend :is([data-group], button)")].find((button) => button.textContent.trim() === name);
group("DIA").click();
await settle();
const off = read(figure);
group("DIA").click();
await settle();
window.done = { before, off, after: read(figure), stacked: read(document.getElementById("stacked")) };
`;

const result = await run(page(body, script), { port: 4623, cdpPort: 9623 });

const failures = [];
const check = (ok, text) => ok || failures.push(text);
const same = (first, second) => JSON.stringify(first) === JSON.stringify(second);
const groupOf = (bar) => bar.split(":")[0];
const fillOf = (bar) => bar.split(":").slice(1).join(":");

check(same(result.before.bars.map(groupOf), ["1", "2", "3", "1", "-"]), `The bars are not in the groups of their rows: ${result.before.bars.map(groupOf)}.`);
check(fillOf(result.before.bars[0]) === fillOf(result.before.bars[3]), "Two bars of one group have different colours.");
check(new Set(result.before.bars.slice(0, 3).map(fillOf)).size === 3, "Bars of different groups have the same colour.");
check(result.before.values === 5, `The group column is a series too: ${result.before.values} values for 5 rows.`);
check(same(result.before.legend, ["DIA:true", "ITP&S:true", "Data Mgmt:true"]), `The legend does not show the groups: ${result.before.legend}.`);
check(same(result.off.names, ["IMTA Support", "Strada", "Solo"]), `Turning DIA off does not close up the bars: ${result.off.names}.`);
check(Math.abs(result.off.start - result.before.start) < 0.01, `The bars move when a group with long names goes: from ${result.before.start} to ${result.off.start}.`);
check(result.off.labels === "Mean of all: 14.9 | Mean of current: 13.1", `{value} in a label is not the mean of the bars that are on: "${result.off.labels}".`);
check(result.before.labels === "Mean: 14.9" && result.before.lines === 1, `Two lines at the same place do not show as one, without the text in brackets: "${result.before.labels}", ${result.before.lines} lines.`);
check(result.off.lines === 2 && result.after.labels === "Mean: 14.9", `Two lines apart do not both show, or do not become one again: ${result.off.lines} lines, then "${result.after.labels}".`);
check(result.off.rows === 5, "Turning a group off took rows out of the table.");
check(result.off.legend[0] === "DIA:false", `The legend does not show DIA as off: ${result.off.legend}.`);
check(same(result.after.names, result.before.names), `Turning DIA on again does not bring back its bars: ${result.after.names}.`);
check(result.stacked.bars.every((bar) => groupOf(bar) === "-"), "A stacked chart colours its bars by group.");

if (failures.length) {
	for (const failure of failures) console.error(`✗ ${failure}`);
	process.exit(1);
}
console.log("✓ A bar chart with a group column colours its bars by group, shows the groups in the legend, and closes up when a group is off.");
