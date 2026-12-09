// A chart with borders that is scaled up after it is rendered, such as a slide deck going fullscreen: its parts go on whole pixels
// of the screen again, as on a chart rendered at that scale, with borders as wide.
//
//   npm run test:border-scale                  test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { counted, fail, pass } from "./report.mjs";

const chart = (id) => `<figure id="${id}" data-chart="column" data-chart-stack style="width: 340px; --tablechart-color-1: #f3e6b0; --tablechart-color-2: #e8f0c8; --tablechart-color-3: #f6d6d6">
	<table><thead><tr><th>Year</th><th>A</th><th>B</th><th>C</th></tr></thead>
	<tbody><tr><th>2023</th><td>34</td><td>22</td><td>18</td></tr><tr><th>2024</th><td>28</td><td>30</td><td>12</td></tr></tbody></table>
</figure>`;

const body = `
<style>.stage { transform-origin: 0 0; position: absolute; top: 10px; }</style>
<div class="stage" id="late" style="left: 10px">${chart("a")}</div>
<div class="stage" id="early" style="left: 900px; transform: scale(2.3)">${chart("b")}</div>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0, animate: false });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(10);
document.getElementById("late").style.transform = "scale(2.3)";
window.dispatchEvent(new Event("resize"));
await frames(5);

// The sides of each part in pixels of the screen, from the left of its chart, and the width of its border.
const parts = (id) => {
	const figure = document.getElementById(id);
	const left = figure.getBoundingClientRect().left;
	return [...figure.querySelectorAll("rect:is(.tablechart-piece, .tablechart-bar)")].map((part) => {
		const box = part.getBoundingClientRect();
		return [box.left - left, box.right - left, box.top, box.bottom].map((side) => +(side * devicePixelRatio).toFixed(2)).join(" ") + " " + getComputedStyle(part).getPropertyValue("--_border-width");
	});
};

// A border is data-edge on a part in the published library, and a line of its own in 2.0, with its own width.
const edges = (id) => [...document.querySelectorAll("#" + id + " .tablechart-border:not([data-hidden])")].map((edge) => getComputedStyle(edge).strokeWidth).join();
window.done = { late: [...parts("a"), edges("a")], early: [...parts("b"), edges("b")], edges: document.querySelectorAll("#a :is([data-edge], .tablechart-border:not([data-hidden]))").length };
`;

const result = await run(page(body, script, "body { width: 1800px; }"), { port: 4622, cdpPort: 9622, width: 1800 });

const failures = [];
const whole = (part) => !part.includes(" ") || part.split(" ").slice(0, 4).every((side) => Number.isInteger(Number(side)));

if (!result.edges) failures.push("The parts have no borders, so this tests nothing.");
if (!result.late.every(whole)) failures.push(`After scaling, parts are between pixels: ${result.late.find((part) => !whole(part))}.`);
if (JSON.stringify(result.late) !== JSON.stringify(result.early)) failures.push(`Scaled after rendering differs from rendered at that scale: ${result.late[0]} and ${result.early[0]}.`);

counted(3);
if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A chart scaled after it is rendered has its parts on whole pixels, with borders as on a chart rendered at that scale.");
