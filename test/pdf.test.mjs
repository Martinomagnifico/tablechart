// What a chart becomes in a tagged PDF: the ready signals, and a summary and table that a screen reader can reach.
//
//   npm run test:pdf                         test the current build (run npm run build first)
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const rows = "<tr><th>2021</th><td>120</td></tr><tr><th>2022</th><td>135</td></tr><tr><th>2023</th><td>128</td></tr><tr><th>2024</th><td>160</td></tr>";
const table = `<table><thead><tr><th>Year</th><th>Value</th></tr></thead><tbody>${rows}</tbody></table>`;
const body = `
<h1>Report</h1>
<figure id="summary" data-chart="line" data-chart-table="never" data-chart-summary="always">
	<figcaption><b>Portfolio value</b></figcaption>${table}
	<div class="chart-summary"><p>The highest value was {highest.value}, in {highest.name}.</p></div>
</figure>
<figure id="table" data-chart="column" data-chart-table="always">
	<figcaption><b>Fees</b></figcaption>${table}
</figure>
<figure id="donut" data-chart="donut" data-chart-table="auto">
	<figcaption><b>Share</b></figcaption>${table}
</figure>`;

const script = `
import { init } from "/tablechart.mjs";
import { Summary } from "/tablechart-summary.mjs";
const html = document.documentElement;
const roles = () => [...document.querySelectorAll("figure")].map((figure) => {
	const svg = figure.querySelector("svg");
	// Hidden from screen readers on the web: the whole plot, or the drawing, so a legend inside the plot is still read.
	const hidden = figure.querySelector(".tablechart-plot").getAttribute("aria-hidden") ?? svg.getAttribute("aria-hidden");
	return [figure.getAttribute("role"), hidden, svg.getAttribute("role"), svg.getAttribute("aria-labelledby")];
});
const widths = () => [...document.querySelectorAll("figure")].map((figure) => Number(figure.querySelector("svg").getAttribute("width")));
const before = [html.hasAttribute("data-tablechart-ready"), html.hasAttribute("data-summary-ready")];
let filled = false;
document.addEventListener("tablechart:summary-ready", () => { filled = document.querySelector("#summary .chart-summary").textContent.includes("160, in 2024"); });
Summary.init();
await init({ threshold: 0, animate: false });
await document.fonts.ready;
const web = roles();
const webWidths = widths();
window.dispatchEvent(new Event("beforeprint"));
const paper = roles();
const paperWidths = widths();
window.dispatchEvent(new Event("afterprint"));
const real = [];
matchMedia("print").addEventListener("change", ({ matches }) => {
	if (matches) real.push(...widths(), ...[...document.querySelectorAll(".tablechart-plot")].map((plot) => plot.clientWidth));
});
window.onPaper = real;
window.done = { before, ready: [html.hasAttribute("data-tablechart-ready"), html.hasAttribute("data-summary-ready")], filled, web, paper, back: roles(), webWidths, paperWidths, backWidths: widths() };
`;

const style = `#table { --tablechart-print-width: 300px; } #donut { --tablechart-print-width: 100mm; }`;
const { value, pdf, after } = await run(page(body, script, style), { port: 4612, cdpPort: 9612, pdf: true, after: "window.onPaper" });

const failures = [];
const check = checkerOf(failures);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

check(same(value.before, [false, false]), "The ready signals are there before the charts are.");
check(same(value.ready, [true, true]), "A ready signal did not come.");
check(value.filled, "data-summary-ready came before the summary was filled.");
check(value.web.every(([figure, plot, svg]) => figure === null && plot === "true" && svg === "presentation"), "On the web, a chart has lost its roles.");
check(value.paper.every(([figure, plot, svg, name]) => figure === "group" && plot === null && svg === "img" && name), "In print, a chart does not have its print roles.");
check(same(value.back, value.web), "After printing, a chart does not have its roles back.");
check(same(value.webWidths, [640, 640, 640]), `Before printing, charts should have their screen width, got ${JSON.stringify(value.webWidths)}.`);
check(same(value.paperWidths, [640, 300, 378]), `During beforeprint, --tablechart-print-width should set the rendered width (px and mm), got ${JSON.stringify(value.paperWidths)}.`);
check(same(value.backWidths, value.webWidths), `After printing, charts should return to their screen width, got ${JSON.stringify(value.backWidths)}.`);
check(after.length === 6 && same(after.slice(0, 3), after.slice(3)), `In Chrome, a chart should have its real width on paper, got ${JSON.stringify(after)}.`);

const document = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
const nodes = [];
let text = "";
for (let n = 1; n <= document.numPages; n++) {
	const one = await document.getPage(n);
	const tree = await one.getStructTree();
	const walk = (node, inside) => {
		if (!node.role) return;
		nodes.push({ role: node.role, alt: node.alt, children: node.children?.length ?? 0, inside });
		for (const child of node.children ?? []) walk(child, node.role === "Figure" ? [...inside, node] : inside);
	};
	if (tree) walk(tree, []);
	text += (await one.getTextContent()).items.map((item) => item.str).join(" ");
}

const figures = nodes.filter(({ role }) => role === "Figure");
const tables = nodes.filter(({ role }) => role === "Table");
const paragraphs = nodes.filter(({ role }) => role === "P");
check(same(figures.map(({ alt }) => alt), ["Portfolio value", "Fees", "Share"]), `Each drawing needs a figure with its caption as its alt text, not: ${JSON.stringify(figures.map(({ alt }) => alt))}.`);
check(!nodes.some(({ inside }) => inside.length), "Something is inside a figure with alt text, where a screen reader may skip it.");
check(tables.length === 2, `Both printed tables (always and short auto donut) should be tables in the PDF, got ${tables.length}.`);
check(/highest value was\s*160/.test(text.replace(/\s+/g, " ")), "The summary is not text in the PDF.");
check(paragraphs.length === 1 && paragraphs[0].children === 1, `The summary sentence is split into ${paragraphs[0]?.children ?? 0} chunks in the PDF.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A tagged PDF has the drawing as a figure, and its summary and table outside it.");
