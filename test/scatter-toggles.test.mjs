// Toggles in the legend of a scatter chart: a group turns off and on, its points and names go, the scale stays, the size entry is
// not a button, and the last group that is on stays on.
//
//   npm run test:scatter-toggles             test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const body = `
<figure id="chart" data-chart="scatter" data-chart-legend="toggle" data-chart-axis>
	<table>
		<thead><tr><th>Variety</th><th>Harvest</th><th>Price</th><th>Trees</th><th data-group>Use</th></tr></thead>
		<tbody>
			<tr><th>Elstar</th><td>40</td><td>2.1</td><td>12</td><td>Eating</td></tr>
			<tr><th>Bramley</th><td>65</td><td>1.6</td><td>8</td><td>Cooking</td></tr>
			<tr><th>Jonagold</th><td>55</td><td>1.9</td><td>20</td><td>Eating</td></tr>
			<tr><th>Boskoop</th><td>70</td><td>1.4</td><td>15</td><td>Cooking</td></tr>
		</tbody>
	</table>
</figure>`;

const script = `
import { addType, init } from "/tablechart.mjs";
import { scatter } from "/tablechart-additional-types.mjs";
addType("scatter", scatter);
await init({ threshold: 0 });
const figure = document.getElementById("chart");
const settle = () => new Promise((ok) => setTimeout(ok, 800));
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
const until = async (test) => { for (let i = 0; i < 600 && !test(); i++) await frames(1); return test(); };
await until(() => figure.classList.contains("is-built"));

// What is shown: a mark or name that is gone has data-ghost or hidden in the published library, and data-hidden in 2.0.
const shown = (element) => !element.hidden && !element.hasAttribute("data-ghost") && !element.hasAttribute("data-hidden");
const groups = () => [...figure.querySelectorAll('.tablechart-legend :is([role="button"], button)')];
const group = (name) => groups().find((button) => button.textContent.trim() === name);
const read = () => ({
	points: [...figure.querySelectorAll(".tablechart-point")].filter(shown).map((point) => Number(point.dataset.row)).sort(),
	names: [...figure.querySelectorAll(".tablechart-categories > *, .tablechart-values .tablechart-name")].filter(shown).map((name) => name.textContent),
	ticks: [...figure.querySelectorAll(".tablechart-tick:not(.tablechart-probe)")].map((tick) => tick.textContent).join(" "),
	buttons: groups().map((name) => name.textContent.trim() + ":" + name.getAttribute("aria-pressed") + (name.getAttribute("aria-disabled") === "true" || name.disabled ? ":disabled" : "")),
	legendHidden: figure.querySelector(".tablechart-legend")?.getAttribute("aria-hidden"),
});

// A real click reaches a group only if it is not inert.
const button = group("Cooking");
const box = button.getBoundingClientRect();
const reachable = button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));

const before = { ...read(), reachable };
button.click();
await settle();
const cookingOff = read();
group("Eating").click();
await settle();
const lastOn = read();
group("Cooking").click();
await settle();
window.done = { before, cookingOff, lastOn, after: read() };
`;

const result = await run(page(body, script), { port: 4619, cdpPort: 9619 });

const failures = [];
const check = checkerOf(failures);
const same = (first, second) => JSON.stringify(first) === JSON.stringify(second);

check(same(result.before.points, [1, 2, 3, 4]), `Before a toggle, not every point is there: ${result.before.points}.`);
check(result.before.reachable, "A click on a group in the legend does not reach it.");
check(result.before.legendHidden === null, "A legend with toggles is hidden from screen readers.");
check(same(result.before.buttons, ["Eating:true", "Cooking:true"]), `The groups are not buttons, or the size entry is one: ${result.before.buttons}.`);
check(same(result.cookingOff.points, [1, 3]), `Turning off Cooking leaves the points ${result.cookingOff.points}.`);
check(!result.cookingOff.names.includes("Bramley") && !result.cookingOff.names.includes("Boskoop"), "The names of a group that is off are still shown.");
check(result.cookingOff.ticks === result.before.ticks, `The scale changed: "${result.before.ticks}" became "${result.cookingOff.ticks}".`);
check(same(result.cookingOff.buttons, ["Eating:true:disabled", "Cooking:false"]), `The last group that is on can still be pressed: ${result.cookingOff.buttons}.`);
check(same(result.lastOn.points, [1, 3]), "The last group that is on was turned off.");
check(same(result.after.points, [1, 2, 3, 4]), `Turning Cooking on again does not bring back its points: ${result.after.points}.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A scatter legend with toggles turns groups off and on, keeps the scale, and keeps the last group on.");
