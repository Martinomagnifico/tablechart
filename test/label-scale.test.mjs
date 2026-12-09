// A chart in a scaled element, such as a slide in fullscreen: its reference labels and the lines to them are as on a chart that is not scaled.
//
//   npm run test:label-scale                  test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { counted, fail, pass } from "./report.mjs";

const rows = [["North", "26"], ["South", "20"], ["East", "14"], ["West", "9"], ["Centre", "3"]];
const table = `<table><thead><tr><th>Team</th><th>Sources</th></tr></thead><tbody>${rows.map(([name, value]) => `<tr><th>${name}</th><td>${value}</td></tr>`).join("")}</tbody></table>`;
const notes = '<div class="chart-annotations"><span data-annotation="reference" data-value="14.6">Mean of all teams 14.60</span><span data-annotation="reference" data-value="mean" data-line="dotted">Mean of shown teams {value}</span></div>';
const chart = (id) => `<figure id="${id}" data-chart="bar" style="width: 600px">${table}${notes}</figure>`;

const body = `
<style>.stage { transform-origin: 0 0; position: absolute; top: 10px; }</style>
<div class="stage" style="left: 10px">${chart("plain")}</div>
<div class="stage" style="left: 700px; transform: scale(1.6)">${chart("scaled")}</div>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0, animate: false });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(10);

// Each line as it is drawn, and each label by its place and size in the chart, without the scale of the page.
const of = (id) => {
	const figure = document.getElementById(id);
	const lines = [...figure.querySelectorAll("path.tablechart-reference")].map((line) => line.getAttribute("d"));
	const labels = [...figure.querySelectorAll('.tablechart-badge[data-kind="reference"]:not(.tablechart-probe)')].map((label) => [label.offsetLeft, label.offsetTop, label.offsetWidth, label.offsetHeight].join(" "));
	return { lines, labels };
};
window.done = { plain: of("plain"), scaled: of("scaled") };
`;

const result = await run(page(body, script, "body { width: 1800px; }"), { port: 4624, cdpPort: 9624, width: 1800 });

const failures = [];
if (result.plain.lines.length < 2 || result.plain.labels.length < 2) failures.push("The chart has no two lines with labels, so this tests nothing.");
if (JSON.stringify(result.plain.lines) !== JSON.stringify(result.scaled.lines)) failures.push(`The lines differ in a scaled element: ${result.plain.lines.join(" | ")} and ${result.scaled.lines.join(" | ")}.`);
if (JSON.stringify(result.plain.labels) !== JSON.stringify(result.scaled.labels)) failures.push(`The labels differ in a scaled element: ${result.plain.labels.join(" | ")} and ${result.scaled.labels.join(" | ")}.`);

counted(3);
if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("In a scaled element, reference labels and the lines to them are as on a chart that is not scaled.");
