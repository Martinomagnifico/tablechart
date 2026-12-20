// The halo of a number on a pattern has the colour of its part, also in a chart without colours of its own, so it can be read.
//
//   npm run test:pattern-halo                 test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { counted, fail, pass } from "./report.mjs";

const head = "<thead><tr><th></th><th>One</th><th>Two</th></tr></thead>";
const table = `<table>${head}<tbody><tr><th>A</th><td>30</td><td>40</td></tr><tr><th>B</th><td>50</td><td>35</td></tr></tbody></table>`;
const steps = `<table><tbody><tr data-kind="total"><th>A</th><td>50</td></tr><tr><th>B</th><td>40</td></tr><tr data-kind="total"><th>C</th><td>90</td></tr></tbody></table>`;

const CHARTS = {
	column: `data-chart="column" data-chart-labels="inside"`,
	stack: `data-chart="column" data-chart-stack`,
	waterfall: `data-chart="waterfall" data-chart-labels="inside"`,
	pie: `data-chart="pie"`,
};

const plainRows = steps.replaceAll(' data-kind="total"', "");
const tableFor = { waterfall: steps, pie: plainRows };
const chart = ([name, attributes]) => `<figure data-of="${name}" ${attributes} data-chart-patterns>${tableFor[name] ?? table}</figure>`;

const body = `<div style="width: 600px; color: #222; background: #fff">${Object.entries(CHARTS).map(chart).join("")}</div>`;

const script = `
import { init, usePatterns } from "/tablechart.mjs";
import { patterns } from "/tablechart-patterns.mjs";
usePatterns(patterns);
await init({ threshold: 0, animate: false });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(30);

const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
const greenOf = (colour) => {
	canvas.fillStyle = colour;
	canvas.fillRect(0, 0, 1, 1);
	return canvas.getImageData(0, 0, 1, 1).data[1];
};

window.done = [...document.querySelectorAll("figure")].map((figure) => ({
	of: figure.dataset.of,
	numbers: [...figure.querySelectorAll(".tablechart-value[data-on-pattern]:not([data-hidden])")].map((value) => {
		const style = getComputedStyle(value);
		return { text: value.textContent, ink: greenOf(style.webkitTextFillColor), halo: greenOf(style.textShadow.match(/^[a-z]+\\([^)]*\\)/)[0]) };
	}),
}));
`;

const result = await run(page(body, script), { port: 4641, cdpPort: 9641 });

const failures = [];
for (const { of, numbers } of result) {
	if (!numbers.length) failures.push(`${of}: no number is on a pattern, so this tests nothing.`);
	for (const { text, ink, halo } of numbers) {
		if (Math.abs(ink - halo) < 80) failures.push(`${of}: the number ${text} (${ink}) has a halo of nearly its own colour (${halo}).`);
	}
}

counted(result.length);
if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A number on a pattern has a halo in the colour of its part.");
