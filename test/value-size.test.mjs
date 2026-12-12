// Columns with larger numbers (`--tablechart-value-size`): the highest column keeps its number, inside the plot.
//
//   npm run test:value-size                   test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { counted, fail, pass } from "./report.mjs";

const SIZES = ["1.2em", "1.6em", "2em", "3em", "48px"];

const head = (...names) => `<thead><tr><th></th>${names.map((name) => `<th>${name}</th>`).join("")}</tr></thead>`;
const body = (rows) => `<tbody>${rows.map(([name, ...values]) => `<tr><th>${name}</th>${values.map((value) => `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody>`;

const single = `<table>${body([["Spring", 58], ["Summer", 72], ["Autumn", 70]])}</table>`;
const stacked = `<table>${head("North", "South")}${body([["Spring", 30, 28], ["Summer", 40, 32], ["Autumn", 38, 32]])}</table>`;
const steps = `<table><tbody><tr data-kind="total"><th>Spring</th><td>58</td></tr><tr><th>Summer</th><td>14</td></tr><tr><th>Autumn</th><td>-2</td></tr></tbody></table>`;

// What each chart shows past the end of its columns.
const KINDS = {
	column: { attrs: 'data-chart="column"', table: single, expected: ["58", "72", "70"] },
	stack: { attrs: 'data-chart="column" data-chart-stack data-chart-values="totals"', table: stacked, expected: ["58", "72", "70"] },
	waterfall: { attrs: 'data-chart="waterfall" data-chart-labels="outside"', table: steps, expected: ["58", "14", "2"] },
};

const charts = Object.entries(KINDS).flatMap(([kind, { attrs, table }]) =>
	SIZES.map((size) => `<figure data-of="${kind} ${size}" ${attrs} style="width: 455px; font-size: 18px; --tablechart-value-size: ${size}">${table}</figure>`)
);

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0, animate: false });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(10);

window.done = [...document.querySelectorAll("figure")].map((figure) => ({
	of: figure.dataset.of,
	numbers: [...figure.querySelectorAll(".tablechart-value:not(.tablechart-probe)")].map((value) => value.textContent),
	above: Math.max(0, ...[...figure.querySelectorAll(".tablechart-value:not(.tablechart-probe)")].map((value) => figure.querySelector(".tablechart-plot").getBoundingClientRect().top - value.getBoundingClientRect().top)),
}));
`;

const result = await run(page(charts.join(""), script), { port: 4627, cdpPort: 9627 });

const failures = [];
for (const { of, numbers, above } of result) {
	const { expected } = KINDS[of.split(" ")[0]];
	const missing = expected.filter((text) => !numbers.some((number) => number.includes(text)));
	if (missing.length) failures.push(`${of}: ${missing.join(" and ")} missing; the chart shows ${numbers.join(", ") || "no numbers"}.`);
	if (above > 1) failures.push(`${of}: a number is ${above.toFixed(1)}px above the plot.`);
}

counted(result.length * 2);
if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("With larger numbers, the highest column, stack and step keep theirs, inside the plot.");
