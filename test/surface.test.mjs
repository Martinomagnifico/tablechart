// A chart rendered on one background and shown on another, such as on a slide after a dark one: its borders follow the background
// it is shown on. And a class on an element around a chart that changes the colour of its columns, as a slide deck can do on a dark
// slide: the borders follow too.
//
//   npm run test:surface                     test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { counted, fail, pass } from "./report.mjs";

const body = `
<section id="top" data-background-color="#003646" style="padding: 20px">
	<figure id="dark" data-chart="column" style="--tablechart-bar-color: #003646">
		<table><thead><tr><th>Level</th><th>Sources</th></tr></thead>
		<tbody><tr><th>A</th><td>3.6</td></tr><tr><th>B</th><td>2.4</td></tr><tr><th>C</th><td>4.7</td></tr></tbody></table>
	</figure>
</section>
<div style="height: 3000px"></div>
<section id="slide" data-background-color="#003646" style="padding: 20px">
	<figure id="chart" data-chart="column" style="--tablechart-bar-color: #003646">
		<table><thead><tr><th>Level</th><th>Sources</th></tr></thead>
		<tbody><tr><th>A</th><td>3.6</td></tr><tr><th>B</th><td>2.4</td></tr><tr><th>C</th><td>4.7</td></tr></tbody></table>
	</figure>
</section>
<style>#second { --tablechart-bar-color: #003646; } .lighter #second { --tablechart-bar-color: #faf5f0; }</style>
<section id="deck" class="lighter" style="background: #faf5f0">
	<figure id="second" data-chart="column">
		<table><thead><tr><th>Level</th><th>Sources</th></tr></thead>
		<tbody><tr><th>A</th><td>3.6</td></tr><tr><th>B</th><td>2.4</td></tr></tbody></table>
	</figure>
</section>
<section id="contrast-demo" style="background: #fff0f5; padding: 20px">
	<figure id="wcag" data-chart="bar" data-chart-stack style="color: #00005e; --tablechart-color-1: #b92c3e; --tablechart-color-2: #1f7b4d; --tablechart-color-3: #358dcd; --tablechart-color-4: #a97418; --tablechart-color-5: #924fb4; --tablechart-contrast-wcag: 2;">
		<table><thead><tr><th>Variety</th><th>Love</th><th>Like</th><th>Fine</th><th>Meh</th><th>No</th></tr></thead>
		<tbody><tr><th>Elstar</th><td>34</td><td>22</td><td>18</td><td>14</td><td>12</td></tr></tbody></table>
	</figure>
	<figure id="patterned" data-chart="column" data-chart-stack data-chart-patterns data-chart-legend data-chart-animate="false" style="--tablechart-color-1: #006a77; --tablechart-color-2: #468691; --tablechart-color-3: #888888; --tablechart-pattern-opacity: 0.65; --tablechart-legend-pattern-opacity: 0.65; --tablechart-contrast-wcag: 2;">
		<table><thead><tr><th>Year</th><th>Dark teal</th><th>Mid teal</th><th>Grey</th></tr></thead>
		<tbody><tr><th>2025</th><td>40</td><td>35</td><td>25</td></tr></tbody></table>
	</figure>
	<figure id="value-aliases" data-chart="bar" data-chart-stack data-chart-animate="false" style="--tablechart-color-1: #111111; --tablechart-color-2: #eeeeee; --tablechart-value-color-on-dark: #ffe082; --tablechart-value-on-dark: #ff80ab; --tablechart-value-on-light: #1a237e;">
		<table><thead><tr><th>Row</th><th>Dark</th><th>Light</th></tr></thead>
		<tbody><tr><th>One</th><td>50</td><td>50</td></tr></tbody></table>
	</figure>
</section>
`;

const script = `
import { init, usePatterns } from "/tablechart.mjs";
import { patterns } from "/tablechart-patterns.mjs";
usePatterns(patterns);
await init({ threshold: 0 });
const figure = document.getElementById("chart");
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(10);
// A border is data-edge on a column in the published library, and a line of its own in 2.0.
const edgesIn = (element) => element.querySelectorAll("[data-edge], .tablechart-border:not([data-hidden])").length;
const edges = () => edgesIn(figure);
// A chart in view builds on the dark slide; the one below it waits there, to be shown after the slide is light.
const dark = document.getElementById("dark");
for (let i = 0; i < 300 && !dark.classList.contains("is-built"); i++) await frames(1);
const onDark = edgesIn(dark);
document.getElementById("slide").setAttribute("data-background-color", "#faf5f0");
figure.scrollIntoView();
for (let i = 0; i < 300 && !figure.classList.contains("is-shown"); i++) await frames(1);
await frames(5);
const onLight = edges();

// The second chart is shown with light columns, so it gets borders; then a class around it makes them dark.
const second = document.getElementById("second");
second.scrollIntoView();
for (let i = 0; i < 300 && !second.classList.contains("is-shown"); i++) await frames(1);
await frames(5);
const light = edgesIn(second);
document.getElementById("deck").classList.remove("lighter");
await frames(5);
const darkColumns = edgesIn(second);

// Switching between WCAG 2 and APCA and calling refresh() updates the colours of values inside bars.
const wcag = document.getElementById("wcag");
wcag.scrollIntoView();
for (let i = 0; i < 300 && !wcag.classList.contains("is-shown"); i++) await frames(1);
await frames(5);
const valueInks = () => Array.from(wcag.querySelectorAll(".tablechart-value")).map((node) => getComputedStyle(node).webkitTextFillColor);
const wcag2 = valueInks();
wcag.style.setProperty("--tablechart-contrast-wcag", "3");
wcag.tablechart.refresh();
await frames(2);
const apca = valueInks();

// Patterns use a lighter or darker OKLab shade of each fill's own hue, opaque, while neutral greys stay neutral.
const patterned = document.getElementById("patterned");
patterned.scrollIntoView();
for (let i = 0; i < 300 && !patterned.classList.contains("is-shown"); i++) await frames(1);
await frames(2);
const parseRgb = (value) => (value?.match(/\\d+/g) ?? []).slice(0, 3).map(Number);
const tileInfo = Array.from(patterned.querySelectorAll("defs pattern")).map((pattern) => {
	const shape = pattern.querySelector("path, circle");
	const paint = shape?.getAttribute("stroke") ?? shape?.getAttribute("fill") ?? "";
	const opacity = shape?.getAttribute("stroke-opacity") ?? shape?.getAttribute("fill-opacity");
	return { paint, rgb: parseRgb(paint), opacity };
});
const legendSquares = Array.from(patterned.querySelectorAll(".tablechart-legend [data-pattern]")).map((item) =>
	decodeURIComponent(item.style.getPropertyValue("--_square")),
);

// --tablechart-value-color-on-dark/light work alongside their legacy aliases, with the new names taking precedence.
const valueAliases = document.getElementById("value-aliases");
valueAliases.scrollIntoView();
for (let i = 0; i < 300 && !valueAliases.classList.contains("is-shown"); i++) await frames(1);
await frames(2);
const aliasInks = Array.from(valueAliases.querySelectorAll('.tablechart-value[data-place="inside"]:not(.tablechart-probe)')).map((node) => getComputedStyle(node).webkitTextFillColor);

window.done = { onDark, onLight, light, dark: darkColumns, wcag2, apca, tileInfo, legendSquares, aliasInks };
`;

const result = await run(page(body, script), { port: 4620, cdpPort: 9620 });

const failures = [];
if (!result.onDark) failures.push("Dark columns on a dark background get no border.");
if (result.onLight) failures.push(`Shown on a light background, ${result.onLight} dark columns keep the border of the dark one.`);
if (!result.light) failures.push("Columns in the colour of the background get no border.");
if (result.dark) failures.push(`After a class around the chart makes the columns dark, ${result.dark} keep their border.`);
if (!result.wcag2.length || JSON.stringify(result.wcag2) === JSON.stringify(result.apca)) {
	failures.push(`Switching --tablechart-contrast-wcag and calling refresh() did not change inside value colours: ${JSON.stringify(result.wcag2)} vs ${JSON.stringify(result.apca)}.`);
}
const [lightTeal, darkTeal, neutralGrey] = result.tileInfo;
if (!lightTeal || lightTeal.rgb[2] <= lightTeal.rgb[0] + 15 || lightTeal.rgb[2] - lightTeal.rgb[0] >= 60 || lightTeal.rgb[1] <= 180 || lightTeal.opacity !== null) {
	failures.push(`Light-going pattern on dark teal should be a soft, opaque lighter teal tint: ${JSON.stringify(lightTeal)}.`);
}
if (!darkTeal || darkTeal.rgb[2] <= darkTeal.rgb[0] + 20 || darkTeal.rgb[1] >= 100 || darkTeal.opacity !== null) {
	failures.push(`Dark-going pattern on mid teal should be an opaque darker teal shade: ${JSON.stringify(darkTeal)}.`);
}
if (!neutralGrey || neutralGrey.rgb[0] !== neutralGrey.rgb[1] || neutralGrey.rgb[1] !== neutralGrey.rgb[2] || neutralGrey.opacity !== null) {
	failures.push(`Pattern on neutral grey should stay neutral and opaque: ${JSON.stringify(neutralGrey)}.`);
}
if (!result.legendSquares[1] || result.legendSquares[1].includes("#000") || !result.legendSquares[1].includes(darkTeal?.paint ?? "missing")) {
	failures.push(`Legend pattern square should use the same shaded ink (${darkTeal?.paint}): ${result.legendSquares[1]}.`);
}
if (result.aliasInks[0] !== "rgb(255, 224, 130)" || result.aliasInks[1] !== "rgb(26, 35, 126)") {
	failures.push(`Expected --tablechart-value-color-on-dark to override --tablechart-value-on-dark and --tablechart-value-on-light to keep working: ${JSON.stringify(result.aliasInks)}.`);
}

counted(10);
if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("The borders of a chart follow the background it is shown on, and a class around it that changes the colour of its columns.");
