// A chart rendered on one background and shown on another, such as on a slide after a dark one: its borders follow the background
// it is shown on. And a class on an element around a chart that changes the colour of its columns, as a slide deck can do on a dark
// slide: the borders follow too.
//
//   npm run test:surface                     test the current build (run npm run build first)
import { page, run } from "./browser.mjs";

const body = `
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
</section>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0 });
const figure = document.getElementById("chart");
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(10);
const edges = () => figure.querySelectorAll("[data-edge]").length;
const onDark = edges();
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
const light = second.querySelectorAll("[data-edge]").length;
document.getElementById("deck").classList.remove("lighter");
await frames(5);
window.done = { onDark, onLight, light, dark: second.querySelectorAll("[data-edge]").length };
`;

const result = await run(page(body, script), { port: 4620, cdpPort: 9620 });

const failures = [];
if (!result.onDark) failures.push("Dark columns on a dark background get no border.");
if (result.onLight) failures.push(`Shown on a light background, ${result.onLight} dark columns keep the border of the dark one.`);
if (!result.light) failures.push("Columns in the colour of the background get no border.");
if (result.dark) failures.push(`After a class around the chart makes the columns dark, ${result.dark} keep their border.`);

if (failures.length) {
	for (const failure of failures) console.error(`✗ ${failure}`);
	process.exit(1);
}
console.log("✓ The borders of a chart follow the background it is shown on, and a class around it that changes the colour of its columns.");
