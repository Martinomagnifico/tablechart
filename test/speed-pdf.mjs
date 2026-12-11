// For the speed test: a report like the Orchard report of the docs, with 1, 100 and 1,000 rows, made into a PDF.
// The lines get all rows; the columns at most 15 kinds and the donut 12 slices, as a report has. It fails if the PDF has an image.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { page, run } from "./browser.mjs";
import { counted, fail, green, pass } from "./report.mjs";

const COUNTS = [1, 100, 1000];
const KINDS = { harvest: 15, share: 12 };

const say = (text) => console.log(green(text));

const body = `
<h1>Orchard report</h1>
<figure id="harvest" data-chart="column" data-chart-stack data-chart-values="total" data-chart-patterns data-chart-legend data-chart-table="auto">
	<figcaption><b>Harvest per kind</b></figcaption>
	<table><thead><tr><th>Kind</th><th>First picking</th><th>Second picking</th></tr></thead><tbody></tbody></table>
</figure>
<figure id="share" data-chart="donut" data-chart-patterns data-chart-legend data-chart-table="auto">
	<figcaption><b>Share of the harvest</b></figcaption>
	<table><thead><tr><th>Kind</th><th>Tonnes</th></tr></thead><tbody></tbody></table>
</figure>
<figure id="sales" data-chart="line" data-chart-values="none" data-chart-legend data-chart-table="auto">
	<figcaption><b>Apples sold</b></figcaption>
	<table><thead><tr><th>Week</th><th data-line="dashed">2024</th><th>2025</th></tr></thead><tbody></tbody></table>
	<div class="chart-summary">
		<p data-series="2">In 2025, most apples were sold in {highest.name}: {highest.value} tonnes.</p>
		<p data-series="1">In 2024, most were sold in {highest.name}: {highest.value} tonnes.</p>
	</div>
</figure>`;

// The same random numbers on every run, so the PDFs can be compared.
const scriptOf = (rows) => `
import { init, usePatterns } from "/tablechart.mjs";
import { patterns } from "/tablechart-patterns.mjs";
import { Summary } from "/tablechart-summary.mjs";
const start = performance.now();
let seed = 2025;
const random = (low, high) => {
	seed = (seed * 16807) % 2147483647;
	return low + Math.round((seed / 2147483647) * (high - low));
};
const kinds = ${JSON.stringify(KINDS)};
const fill = (id, row) => {
	const length = Math.min(${rows}, kinds[id] ?? Infinity);
	document.querySelector("#" + id + " tbody").innerHTML = Array.from({ length }, (_one, index) => row(index)).join("");
};
const picked = Array.from({ length: ${rows} }, () => [random(15, 50), random(5, 25)]);
const walk = (start, low, high) => {
	let value = start;
	return Array.from({ length: ${rows} }, (_one, index) => {
		if (index) value = Math.min(high, Math.max(low, value + random(-2, 2)));
		return value;
	});
};
const [lastYear, thisYear] = [walk(15, 5, 30), walk(25, 12, 45)];
fill("harvest", (index) => "<tr><th>Kind " + (index + 1) + "</th><td>" + picked[index][0] + "</td><td>" + picked[index][1] + "</td></tr>");
fill("share", (index) => "<tr><th>Kind " + (index + 1) + "</th><td>" + (picked[index][0] + picked[index][1]) + "</td></tr>");
fill("sales", (index) => "<tr><th>Week " + (index + 1) + "</th><td>" + lastYear[index] + "</td><td>" + thisYear[index] + "</td></tr>");
usePatterns(patterns);
Summary.init();
await init({ threshold: 0, animate: false });
await document.fonts.ready;
window.done = { ready: performance.now() - start };
`;

// The images in the PDF, also those inside a pattern that Chrome made a picture of.
const imagesIn = (pdf) => (pdf.toString("latin1").match(/\/Subtype\s*\/Image/g) ?? []).length;

const rowsOf = (n) => `${n.toLocaleString("en")} ${n === 1 ? "row" : "rows"}`;
const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;

/** Makes the PDFs, prints a table of their times and sizes, and reports a pass or a failure; true if it passed. */
export const reportPdfs = async () => {
	const results = [];
	for (const rows of COUNTS) {
		const { value, pdf, printing } = await run(page(body, scriptOf(rows), "@page { size: A4; margin: 12mm; }"), { port: 4613, cdpPort: 9613, pdf: true, timeout: 300_000 });
		const document = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
		results.push({ rows, ready: value.ready, printing, size: pdf.length, pages: document.numPages, images: imagesIn(pdf) });
	}

	const width = 12;
	say(`\nHow fast a report becomes a PDF: two lines with a summary, and with patterns, at most ${KINDS.harvest} stacked columns and ${KINDS.share} slices.\n`);
	say(`  ${"".padEnd(12)}${["Charts", "PDF", "Size", "Pages"].map((head) => head.padStart(width)).join("")}`);
	for (const r of results) {
		const cells = [seconds(r.ready), seconds(r.printing), `${Math.round(r.size / 1024)} kB`, String(r.pages)];
		say(`  ${rowsOf(r.rows).padEnd(12)}${cells.map((cell) => cell.padStart(width)).join("")}`);
	}

	console.log("");
	const raster = results.filter((r) => r.images);
	if (raster.length) {
		fail(`The PDF has images, so not all of it is vectors: ${raster.map((r) => `${r.images} with ${rowsOf(r.rows)}`).join(", ")}.`);
		return false;
	}
	counted(results.length);
	const listed = COUNTS.map((n) => n.toLocaleString("en"));
	pass(`A report PDF with ${listed.slice(0, -1).join(", ")} and ${listed.at(-1)} rows has no images: the charts and their patterns stay vectors.`);
	return true;
};
