// Standalone SVG export: valid XML, resolved hex colours, unique defs IDs, 2-layer vector halos,
// patterns, gradients, rotated and wrapped labels, legends without underlines, and export options.
//
//   npm run test:svg                     test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const stacked = `<figure id="stacked" data-chart="column" data-chart-stack data-chart-patterns data-chart-values="all" data-chart-legend>
<figcaption><b>Quarterly harvest</b> <span>Kilos by orchard</span></figcaption>
<table><thead><tr><th>Quarter</th><th>North</th><th>South</th></tr></thead>
<tbody><tr><th>Q1</th><td>40</td><td>30</td></tr><tr><th>Q2</th><td>55</td><td>35</td></tr><tr><th>Q3</th><td>45</td><td>50</td></tr></tbody></table>
</figure>`;

const donut = `<figure id="donut" data-chart="donut" data-chart-patterns data-chart-legend>
<figcaption><b>Apple use</b></figcaption>
<table><tbody><tr data-kind="total"><th>Picked</th><td>100</td></tr><tr><th>Juiced</th><td>50</td></tr><tr><th>Eaten</th><td>35</td></tr><tr><th>Stored</th><td>15</td></tr></tbody></table>
</figure>`;

const line = `<figure id="line" data-chart="line" data-chart-legend>
<figcaption><b>Yield trend</b></figcaption>
<table><thead><tr><th>Month</th><th>Actual</th><th data-line="dashed">Target</th></tr></thead>
<tbody><tr><th>Jan</th><td>20</td><td>25</td></tr><tr><th>Feb</th><td>34</td><td>30</td></tr><tr><th>Mar</th><td>28</td><td>35</td></tr><tr><th>Apr</th><td>46</td><td>40</td></tr></tbody></table>
<div class="chart-annotations"><p data-annotation="reference" data-value="32">Goal</p></div>
</figure>`;

const scatter = `<figure id="scatter" data-chart="scatter" data-chart-axis>
<figcaption><b>Height vs weight</b></figcaption>
<table><thead><tr><th>Name</th><th>Height</th><th>Weight</th></tr></thead>
<tbody><tr><th>A</th><td>160</td><td>58</td></tr><tr><th>B</th><td>172</td><td>68</td></tr><tr><th>C</th><td>184</td><td>82</td></tr></tbody></table>
</figure>`;

const area = `<figure id="area" data-chart="area">
<figcaption><b>Rainfall</b></figcaption>
<table><thead><tr><th>Month</th><th>East</th><th>West</th></tr></thead>
<tbody><tr><th>Jan</th><td>12</td><td>8</td></tr><tr><th>Feb</th><td>24</td><td>16</td></tr><tr><th>Mar</th><td>18</td><td>22</td></tr></tbody></table>
</figure>`;

const bars = `<figure id="bars" data-chart="bar">
<figcaption><b>Long names</b></figcaption>
<table><thead><tr><th>Region</th><th>Count</th></tr></thead>
<tbody><tr><th>Northern mountain orchard cooperative</th><td>42</td></tr><tr><th>South</th><td>19</td></tr></tbody></table>
</figure>`;

const script = `
import { addType, init, usePatterns } from "/tablechart.mjs";
import { scatter } from "/tablechart-additional-types.mjs";
import { patterns } from "/tablechart-patterns.mjs";
import { toSvg, downloadSvg } from "/tablechart-svg.mjs";

addType("scatter", scatter);
usePatterns(patterns);
await init({ threshold: 0, animate: false });
for (let i = 0; i < 4; i++) await new Promise((ok) => requestAnimationFrame(ok));

const inspect = (xml) => {
	const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
	const svg = doc.documentElement;
	const parseErrors = doc.querySelectorAll("parsererror").length;
	const defs = svg.querySelector("defs");
	const ids = defs ? [...defs.querySelectorAll("[id]")].map((el) => el.getAttribute("id")) : [];
	const urlMatches = [...xml.matchAll(/url\\(#([^)]+)\\)/g)].map((m) => m[1]);
	const missingUrls = urlMatches.filter((id) => !ids.includes(id));
	const texts = [...svg.querySelectorAll("text")];
	const haloLayers = texts.filter((el) => el.getAttribute("fill") === "none" && el.getAttribute("stroke-linejoin") === "round");
	const underlines = texts.filter((el) => (el.getAttribute("text-decoration") || "").includes("underline"));
	const patternsInDefs = defs ? [...defs.querySelectorAll("pattern")].map((el) => el.getAttribute("id")) : [];
	const gradientsInDefs = defs ? [...defs.querySelectorAll("linearGradient, radialGradient")].map((el) => el.getAttribute("id")) : [];
	const firstRect = svg.querySelector(":scope > rect");
	const hasBackground = Boolean(
		firstRect &&
		Number(firstRect.getAttribute("x")) === 0 &&
		Number(firstRect.getAttribute("y")) === 0 &&
		Number(firstRect.getAttribute("width")) === Number(svg.getAttribute("width")) &&
		Number(firstRect.getAttribute("height")) === Number(svg.getAttribute("height"))
	);
	return {
		xml,
		parseErrors,
		width: Number(svg.getAttribute("width")),
		height: Number(svg.getAttribute("height")),
		role: svg.getAttribute("role"),
		title: svg.querySelector(":scope > title")?.textContent ?? null,
		hasXmlHeader: xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'),
		hasUnresolvedCss: /var\\(--|oklch\\(|color-mix\\(|light-dark\\(/i.test(xml),
		hasQuotedFontEntity: /font-family="[^"]*&quot;/i.test(xml),
		hasRasterFilter: /<filter|feDropShadow|paint-order/i.test(xml),
		longDecimals: [...xml.matchAll(/="([^"]*)"/g)].flatMap((m) => m[1].match(/\\d+\\.\\d{3,}/g) ?? []),
		ids,
		missingUrls,
		patternsInDefs,
		gradientsInDefs,
		textCount: texts.length,
		textContents: texts.filter((el) => el.getAttribute("aria-hidden") !== "true").map((el) => el.textContent),
		boldTitles: texts.filter((el) => el.textContent === "Quarterly harvest" && Number(el.getAttribute("font-weight")) >= 600).length,
		haloCount: haloLayers.length,
		underlineCount: underlines.length,
		hasBackground,
		backgroundFill: hasBackground ? firstRect.getAttribute("fill") : null,
		dashedPaths: [...svg.querySelectorAll("path[stroke-dasharray]")].map((el) => el.getAttribute("stroke-dasharray")),
		rotatedTexts: texts.filter((el) => (el.getAttribute("transform") || "").includes("rotate(")).map((el) => ({ text: el.textContent, transform: el.getAttribute("transform") })),
		clipPaths: defs ? defs.querySelectorAll("clipPath").length : 0,
		rectCount: svg.querySelectorAll("rect").length,
		wrappedLines: texts.filter((el) => /Northern|mountain|orchard|cooperative/.test(el.textContent || "")).map((el) => ({ text: el.textContent, y: Number(el.getAttribute("y")) })),
	};
};

const stackedEl = document.getElementById("stacked");
const stackedFirst = inspect(toSvg(stackedEl));
const stackedSecond = inspect(toSvg(stackedEl));
const stackedNoTitle = inspect(toSvg(stackedEl, { title: false }));
const stackedNoLegend = inspect(toSvg(stackedEl, { legend: false }));
const stackedNoBg = inspect(toSvg(stackedEl, { background: false }));
const stackedCustomBg = inspect(toSvg(stackedEl, { background: "#f4f1ea" }));
const stackedDecorative = inspect(toSvg(stackedEl, { decorative: true }));
const stackedPrefixed = inspect(toSvg(stackedEl, { prefix: "orchard" }));
const stackedPadded = inspect(toSvg(stackedEl, { padding: 20 }));
const fromTable = inspect(toSvg(stackedEl.querySelector("table")));

let downloaded = null;
const origCreate = URL.createObjectURL;
const origClick = HTMLAnchorElement.prototype.click;
URL.createObjectURL = (blob) => {
	downloaded = { type: blob.type, size: blob.size };
	return "blob:test";
};
HTMLAnchorElement.prototype.click = function () {
	if (downloaded) downloaded.filename = this.download;
};
downloadSvg(stackedEl);
const downloadedDefault = downloaded;
downloaded = null;
downloadSvg(stackedEl, "custom-report");
const downloadedCustom = downloaded;
URL.createObjectURL = origCreate;
HTMLAnchorElement.prototype.click = origClick;

window.done = {
	stackedFirst,
	stackedSecond,
	stackedNoTitle,
	stackedNoLegend,
	stackedNoBg,
	stackedCustomBg,
	stackedDecorative,
	stackedPrefixed,
	stackedPadded,
	fromTable,
	downloadedDefault,
	downloadedCustom,
	donut: inspect(toSvg(document.getElementById("donut"))),
	line: inspect(toSvg(document.getElementById("line"))),
	scatter: inspect(toSvg(document.getElementById("scatter"))),
	area: inspect(toSvg(document.getElementById("area"))),
	bars: inspect(toSvg(document.getElementById("bars"))),
};
`;

const result = await run(page(stacked + donut + line + scatter + area + bars, script, "body { max-width: 640px; }"), { port: 4638, cdpPort: 9638 });

const failures = [];
const check = checkerOf(failures);

for (const [name, sample] of [
	["stacked", result.stackedFirst],
	["donut", result.donut],
	["line", result.line],
	["scatter", result.scatter],
	["area", result.area],
	["bars", result.bars],
]) {
	check(sample.hasXmlHeader, `${name}: missing XML header.`);
	check(sample.parseErrors === 0, `${name}: SVG failed XML parsing (${sample.parseErrors} errors).`);
	check(!sample.hasUnresolvedCss, `${name}: unresolved CSS colour or variable left in SVG.`);
	check(!sample.hasQuotedFontEntity, `${name}: font-family should use single quotes instead of &quot;.`);
	check(sample.hasRasterFilter === false, `${name}: raster filter or paint-order found in SVG.`);
	check(sample.longDecimals.length === 0, `${name}: expected at most 2 decimals in SVG attributes, found ${JSON.stringify(sample.longDecimals.slice(0, 5))}.`);
	check(sample.missingUrls.length === 0, `${name}: unresolved url(#...) refs: ${JSON.stringify(sample.missingUrls)}.`);
	check(sample.underlineCount === 0, `${name}: legend or chart text should not be underlined (${sample.underlineCount}).`);
	check(sample.width > 100 && sample.height > 100 && Number.isInteger(sample.width) && Number.isInteger(sample.height), `${name}: unexpected dimensions ${sample.width}x${sample.height}.`);
}

// Patterns, 2-layer halos, bold caption, unique IDs across consecutive calls.
check(result.stackedFirst.patternsInDefs.length >= 2, `stacked: expected pattern defs, got ${result.stackedFirst.patternsInDefs.length}.`);
const overlap = result.stackedFirst.patternsInDefs.filter((id) => result.stackedSecond.patternsInDefs.includes(id));
check(overlap.length === 0, `Two toSvg() calls must produce unique IDs; overlapping: ${JSON.stringify(overlap)}.`);
check(result.stackedFirst.haloCount > 0, `stacked: expected 2-layer vector halos on patterned values, got 0.`);
check(result.stackedFirst.boldTitles === 1, `stacked: expected bold caption title "Quarterly harvest".`);
check(result.stackedFirst.textContents.includes("Kilos by orchard"), `stacked: missing caption subtitle.`);
check(result.stackedFirst.textContents.includes("North") && result.stackedFirst.textContents.includes("South"), `stacked: missing legend text.`);
check(result.stackedFirst.clipPaths >= 2, `stacked: expected clipped vector pattern swatches in legend.`);
check(result.stackedFirst.hasBackground, `stacked: expected background rect by default.`);

// Donut export.
check(result.donut.patternsInDefs.length >= 2, `donut: expected pattern defs.`);
check(result.donut.textContents.includes("100"), `donut: missing centre total text "100".`);

// Line chart: dashed stroke without px, reference badge.
check(result.line.dashedPaths.length > 0 && result.line.dashedPaths.every((dash) => !dash.includes("px")), `line: expected dashed paths without px units, got ${JSON.stringify(result.line.dashedPaths)}.`);
check(result.line.textContents.includes("Goal"), `line: missing reference badge text "Goal".`);

// Scatter chart: rotated y-axis title.
check(result.scatter.rotatedTexts.some((entry) => entry.text === "Weight" && entry.transform.includes("rotate(-90")), `scatter: expected rotated y-axis title "Weight", got ${JSON.stringify(result.scatter.rotatedTexts)}.`);

// Area chart: gradient defs.
check(result.area.gradientsInDefs.length >= 2, `area: expected linearGradient defs, got ${result.area.gradientsInDefs.length}.`);

// Bar chart: wrapped long category name split into multiple <text> lines.
const uniqueY = new Set(result.bars.wrappedLines.map((line) => Math.round(line.y)));
check(uniqueY.size >= 2, `bars: expected wrapped category name across >= 2 lines, got ${JSON.stringify(result.bars.wrappedLines)}.`);

// Export options.
check(!result.stackedNoTitle.textContents.includes("Quarterly harvest") && result.stackedNoTitle.height < result.stackedFirst.height, `title: false should omit caption and reduce height.`);
check(!result.stackedNoLegend.textContents.includes("North") && result.stackedNoLegend.height < result.stackedFirst.height, `legend: false should omit legend and reduce height.`);
check(!result.stackedNoBg.hasBackground, `background: false should omit background rect.`);
check(result.stackedCustomBg.hasBackground && result.stackedCustomBg.backgroundFill === "#f4f1ea", `background string should set hex fill, got ${result.stackedCustomBg.backgroundFill}.`);
check(result.stackedDecorative.title === null && result.stackedDecorative.role === null, `decorative: true should omit <title> and role="img".`);
check(result.stackedPrefixed.ids.length > 0 && result.stackedPrefixed.ids.every((id) => id.startsWith("orchard-")), `prefix option should prefix all defs IDs: ${JSON.stringify(result.stackedPrefixed.ids)}.`);
check(Math.abs(result.stackedPadded.width - result.stackedFirst.width - 40) < 0.1 && Math.abs(result.stackedPadded.height - result.stackedFirst.height - 40) < 0.1, `padding: 20 should add 40px to width and height.`);
check(result.fromTable.parseErrors === 0 && result.fromTable.width === result.stackedFirst.width, `Passing <table> directly should export its enclosing chart.`);
check(
	result.downloadedDefault?.filename === "quarterly-harvest-kilos-by-orchard.svg" && result.downloadedDefault?.type.startsWith("image/svg+xml") && result.downloadedDefault?.size > 500,
	`downloadSvg default download wrong: ${JSON.stringify(result.downloadedDefault)}.`,
);
check(result.downloadedCustom?.filename === "custom-report.svg", `downloadSvg custom filename should append .svg: ${JSON.stringify(result.downloadedCustom)}.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("Standalone SVG export produces valid, pure-vector SVGs with patterns, gradients, 2-layer halos, wrapped/rotated text and options.");
