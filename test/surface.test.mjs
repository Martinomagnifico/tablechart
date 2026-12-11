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
</section>
`;

const script = `
import { init } from "/tablechart.mjs";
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
const valueInks = () => Array.from(wcag.querySelectorAll(".tablechart-value")).map((node) => getComputedStyle(node).color);
const wcag2 = valueInks();
wcag.style.setProperty("--tablechart-contrast-wcag", "3");
wcag.tablechart.refresh();
await frames(2);
const apca = valueInks();

window.done = { onDark, onLight, light, dark: darkColumns, wcag2, apca };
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

counted(5);
if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("The borders of a chart follow the background it is shown on, and a class around it that changes the colour of its columns.");
