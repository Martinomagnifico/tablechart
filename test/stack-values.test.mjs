// Which numbers a stacked chart shows with `data-chart-values`: by default no number inside a stack of one part, and no totals
// if every stack adds up to the same; and `parts`, `total`, `all` and `none`.
//
//   npm run test:stack-values                test the current build (run npm run build first)
import { page, run } from "./browser.mjs";

const table = (rows) => `<table><thead><tr><th>Team</th><th>A</th><th>B</th><th>C</th></tr></thead><tbody>${rows
	.map(([name, ...cells]) => `<tr><th>${name}</th>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
	.join("")}</tbody></table>`;

const mixed = table([["North", 20, 30, 10], ["South", 15, "", ""], ["East", 10, 10, 25]]);
const tipped = table([["North", 20, 30, 10], ["South", 15, "", ""], ["East", 5, 10, 25]]);
const shares = table([["North", 20, 30, 50], ["South", 40, 40, 20]]);
const split = table([["North", 12, -4, 6], ["South", -5, 8, -3]]);
const single = table([["North", 20, "", ""], ["South", "", 35, ""], ["East", "", "", 12]]);

const charts = {
	auto: `<figure data-chart="column" data-chart-stack>${mixed}</figure>`,
	alike: `<figure data-chart="bar" data-chart-stack>${shares}</figure>`,
	parts: `<figure data-chart="column" data-chart-stack data-chart-values="parts">${mixed}</figure>`,
	total: `<figure data-chart="bar" data-chart-stack data-chart-values="total">${mixed}</figure>`,
	all: `<figure data-chart="column" data-chart-stack data-chart-values="all">${shares}</figure>`,
	none: `<figure data-chart="column" data-chart-stack data-chart-values="none">${mixed}</figure>`,
	single: `<figure data-chart="bar" data-chart-stack style="width: 600px">${single}</figure>`,
	tip: `<figure data-chart="column" data-chart-stack data-chart-values="parts">${tipped}</figure>`,
	split: `<figure data-chart="column" data-chart-stack>${split}</figure>`,
};

const body = Object.entries(charts)
	.map(([name, html]) => html.replace("<figure", `<figure id="${name}"`))
	.join("\n");

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0, animate: false });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(10);

// Per chart: the totals that are shown, and per row the numbers inside the parts that are shown. A number that is left out has
// data-place="none" in the published library, and data-hidden or no element in the factory, where a total has no series.
const placed = (value) => !value.hasAttribute("data-hidden") && !!value.dataset.place && value.dataset.place !== "none";
const read = (figure) => ({
	leftOut: figure.hasAttribute("data-left-out"),
	totals: [...figure.querySelectorAll('.tablechart-value:not(.tablechart-probe):is([data-kind="total"], :not([data-series]))')].filter((total) => !total.hasAttribute("data-hidden") && total.dataset.place !== "none").length,
	parts: [...figure.querySelectorAll(".tablechart-value[data-series]")].reduce((rows, value) => {
		const row = Number(value.dataset.row) - 1;
		rows[row] = (rows[row] ?? 0) + (placed(value) ? 1 : 0);
		return rows;
	}, [...figure.querySelectorAll("tbody tr")].map(() => 0)),
});

// Per row of a stack with values on both sides of zero: the top and bottom of each part, in the order of the series.
const edges = (id, row) => [...document.querySelectorAll(\`#\${id} .tablechart-bar[data-row="\${row}"]\`)]
	.sort((first, second) => Number(first.dataset.series) - Number(second.dataset.series))
	.map((bar) => { const box = bar.getBoundingClientRect(); return [Math.round(box.top), Math.round(box.bottom)]; });

const done = Object.fromEntries([...document.querySelectorAll("figure")].map((figure) => [figure.id, read(figure)]));

// A total the chart does not show is still in the tooltip.
document.querySelector("#tip").scrollIntoView();
await new Promise((ok) => setTimeout(ok, 300));
const plot = document.querySelector("#tip .tablechart-plot");
const part = document.querySelector('#tip :is(.tablechart-piece, .tablechart-bar)[data-row="1"]').getBoundingClientRect();
plot.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: part.left + part.width / 2, clientY: part.top + part.height / 2 }));
await frames(5);
done.tip = document.querySelector(".tablechart-tooltip:not([hidden])")?.textContent ?? "";
done.split = [edges("split", 1), edges("split", 2)];
window.done = done;
`;

// High enough that every number fits in its part, so only data-chart-values decides which numbers show; the tooltip chart as it is.
const result = await run(page(body, script, "figure:not(#tip) { --tablechart-height: 500px; }"), { port: 4618, cdpPort: 9618 });

const failures = [];
const check = (ok, text) => ok || failures.push(text);
const same = (first, second) => JSON.stringify(first) === JSON.stringify(second);

check(result.auto.totals === 3, `By default a chart with different totals shows them, not ${result.auto.totals}.`);
check(same(result.auto.parts, [3, 0, 3]), `By default a stack of one part has no number inside: ${JSON.stringify(result.auto.parts)}.`);
check(result.alike.totals === 0, `Stacks that all add up to 100 still have ${result.alike.totals} totals.`);
check(same(result.alike.parts, [3, 3]), "Without totals, the numbers inside the parts are missing.");
check(result.parts.totals === 0 && same(result.parts.parts, [3, 1, 3]), `"parts" does not show only the parts: ${JSON.stringify(result.parts)}.`);
check(result.total.totals === 3 && same(result.total.parts, [0, 0, 0]), `"total" does not show only the totals: ${JSON.stringify(result.total)}.`);
check(result.all.totals === 2 && same(result.all.parts, [3, 3]), `"all" does not show both: ${JSON.stringify(result.all)}.`);
check(/60/.test(result.tip), `The tooltip has no total when the chart shows none: "${result.tip}".`);
check(!result.single.leftOut, "Stacks of one part count as leaving values out, so they get a tooltip they do not need.");
check(result.none.totals === 0 && same(result.none.parts, [0, 0, 0]), `"none" still shows numbers: ${JSON.stringify(result.none)}.`);

// A part above zero goes on the parts above zero, and a part below zero under the parts below zero.
const near = (first, second) => Math.abs(first - second) <= 3;
const [[north12, north4, north6], [south5, south8, south3]] = result.split;
check(near(north12[1], north4[0]) && north4[1] > north12[1] && near(north6[1], north12[0]), `A part below zero does not hang from the baseline: ${JSON.stringify(result.split[0])}.`);
check(near(south5[0], south8[1]) && near(south3[0], south5[1]) && south8[1] < south5[1], `A part above zero does not stand on the baseline: ${JSON.stringify(result.split[1])}.`);

if (failures.length) {
	for (const failure of failures) console.error(`✗ ${failure}`);
	process.exit(1);
}
console.log("✓ A stacked chart shows the numbers that data-chart-values asks for, and by default no number twice and no totals that are all alike.");
console.log("✓ In a stack, the parts above zero go up from the baseline and the parts below zero go down from it.");
