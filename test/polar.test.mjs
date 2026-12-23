// A column, line or area chart with `data-chart-polar` is round: a spoke per category, closed lines, wedges, a legend and a tooltip.
//
//   npm run test:polar                 test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, counted, fail, pass } from "./report.mjs";

const head = "<thead><tr><th></th><th>One</th><th>Two</th></tr></thead>";
const rows = [["A", 30, 40], ["B", 50, 35], ["C", 45, 60], ["D", 20, 25], ["E", 35, 30]];
const table = `<table>${head}<tbody>${rows.map(([name, one, two]) => `<tr><th>${name}</th><td>${one}</td><td>${two}</td></tr>`).join("")}</tbody></table>`;

const reference = `<div class="chart-annotations"><span data-annotation="reference" data-value="40">Goal</span></div>`;

const CHARTS = {
	line: `data-chart="line" data-chart-polar`,
	area: `data-chart="area" data-chart-polar data-chart-stack`,
	column: `data-chart="column" data-chart-polar data-chart-tooltip="true"`,
	bar: `data-chart="bar" data-chart-polar`,
	off: `data-chart="line" data-chart-polar="false"`,
	reference: `data-chart="line" data-chart-polar`,
	pointmode: `data-chart="column" data-chart-tooltip="point"`,
};

const body = Object.entries(CHARTS)
	.map(([name, attributes]) => `<figure data-of="${name}" ${attributes}>${table}${name === "reference" ? reference : ""}</figure>`)
	.join("");

const script = `
import { init } from "/tablechart.mjs";
const warnings = [];
const warn = console.warn;
console.warn = (...parts) => { warnings.push(String(parts[0])); warn(...parts); };
await init({ threshold: 0, animate: false });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(20);

const of = (name) => document.querySelector('figure[data-of="' + name + '"]');
const charts = Object.fromEntries([...document.querySelectorAll("figure")].map((figure) => [figure.dataset.of, {
	lines: [...figure.querySelectorAll(".tablechart-series")].map((line) => line.getAttribute("d")),
	areas: [...figure.querySelectorAll(".tablechart-area")].map((area) => area.getAttribute("d")),
	wedges: figure.querySelectorAll(".tablechart-bar").length,
	boxes: figure.querySelectorAll("rect.tablechart-bar, .tablechart-bar[d^='M'][d*='A']").length,
	names: figure.querySelectorAll(".tablechart-name:not(.tablechart-probe, [data-hidden])").length,
	values: figure.querySelectorAll(".tablechart-value:not(.tablechart-probe, [data-hidden])").length,
	legend: !!figure.querySelector(".tablechart-legend"),
	references: figure.querySelectorAll("[class*='tablechart-reference']").length,
}]));

// The pointer just above the middle, on the spoke of the first category, shows its tooltip.
const plot = of("column").querySelector(".tablechart-plot");
const svg = plot.querySelector("svg").getBoundingClientRect();
const point = (x, y) => plot.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: x, clientY: y }));
point(svg.left + svg.width / 2, svg.top + svg.height / 2 - 30);
await frames(5);
const tipNow = () => document.querySelector(".tablechart-tooltip:not([hidden])");
const tip = tipNow()?.textContent ?? "";

// On a point of the second line of the radar chart, that series is in bold and its point is larger.
const pointAt = async (name, selector, dx = 0, dy = 0) => {
	const target = of(name).querySelector(selector).getBoundingClientRect();
	const own = of(name).querySelector(".tablechart-plot");
	const [clientX, clientY] = [target.left + target.width / 2 + dx, target.top + target.height / 2 + dy];
	own.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX, clientY, screenX: clientX, screenY: clientY }));
	await frames(5);
};
await pointAt("line", '.tablechart-point[data-series="2"][data-row="3"]');
const focus = tipNow()?.querySelector("[data-focus]")?.textContent ?? "";
const pointed = !!of("line").querySelector('.tablechart-point[data-series="2"][data-row="3"][data-pointed]');

// With data-chart-tooltip="point", a column shows only its own value, and the room above it shows nothing.
await pointAt("pointmode", '.tablechart-bar[data-series="2"][data-row="2"]');
const single = tipNow()?.textContent ?? "";
await pointAt("pointmode", '.tablechart-bar[data-series="1"][data-row="4"]', 0, -120);
const above = tipNow()?.textContent ?? "";

window.done = { charts, warnings, tip, focus, pointed, single, above };
`;

const result = await run(page(body, script), { port: 4641, cdpPort: 9641 });
const { charts, warnings, tip, focus, pointed, single, above } = result;
const failures = [];
const check = checkerOf(failures);
const closed = (path) => /Z$/.test(path ?? "");

check(charts.line.lines.length === 2 && charts.line.lines.every(closed), `A polar line chart should have two closed lines, got ${JSON.stringify(charts.line.lines)}.`);
check(charts.line.names === 5, `A polar line chart should have a name per category, got ${charts.line.names}.`);
check(charts.line.values === 0, `A polar line chart should have no numbers at its points, got ${charts.line.values}.`);
check(charts.line.legend, "A polar line chart with two series should have a legend, as its lines have no names at their ends.");
check(charts.area.areas.length === 2 && charts.area.areas[1].split("M").length === 3, `The upper area of a polar stack should be a ring with a hole, got ${JSON.stringify(charts.area.areas)}.`);
check(charts.column.wedges === 10, `A polar column chart should have a wedge per series and category, got ${charts.column.wedges}.`);
check(/A/.test(tip) && /30/.test(tip) && /40/.test(tip), `The tooltip near the top spoke should show category A, got "${tip}".`);
check(warnings.some((text) => /bar chart cannot be polar/.test(text)), `A polar bar chart should warn, got ${JSON.stringify(warnings)}.`);
check(charts.off.lines.every((path) => !closed(path)), "A line chart with data-chart-polar=\"false\" should not be round.");
check(charts.reference.references === 0 && warnings.some((text) => /no reference lines/.test(text)), "A polar chart should leave out its reference line and warn.");

check(/Two/.test(focus) && /60/.test(focus), `On the point of series Two at C, that series should be in bold, got "${focus}".`);
check(pointed, "The point that the tooltip is about should get data-pointed.");
check(/35/.test(single) && !/50/.test(single), `With data-chart-tooltip="point", only the column pointed at should show, got "${single}".`);
check(above === "", `With data-chart-tooltip="point", the room above a column should show no tooltip, got "${above}".`);

counted(Object.keys(charts).length);
if (failures.length) {
	for (const failure of failures) fail(failure);
	process.exit(1);
}
pass(`Column, line and area charts with data-chart-polar are round, with a legend, a tooltip by angle with the nearest series in bold, and no annotations; a bar chart is not. data-chart-tooltip="point" shows one value.`);
