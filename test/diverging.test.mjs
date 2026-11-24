// A diverging chart: the sides of zero, the split of the middle answer, the net total, a scale as wide on both sides, numbers
// along the axis without a minus sign, and a toggle that turns off both halves of the middle answer.
//
//   npm run test:diverging                   test the current build (run npm run build first)
import { page, run } from "./browser.mjs";

// The order of the left side is from the middle outwards: "Not very" is next to zero, "Not at all" outside it.
const body = `
<figure id="chart" data-chart="diverging" data-chart-axis data-chart-legend="toggle">
	<table>
		<thead><tr><th>Choice</th><th data-side="left">Not at all</th><th data-side="left">Not very</th><th data-side="middle">Somewhat</th><th>Important</th><th>Very</th></tr></thead>
		<tbody>
			<tr><th>Taste</th><td>1</td><td>2</td><td>8</td><td>22</td><td>67</td></tr>
			<tr><th>Packaging</th><td>30</td><td>28</td><td>22</td><td>12</td><td>8</td></tr>
		</tbody>
	</table>
</figure>`;

const script = `
import { addType, init } from "/tablechart.mjs";
import { diverging } from "/tablechart-additional-types.mjs";
addType("diverging", diverging);
await init({ threshold: 0 });
const figure = document.getElementById("chart");
const settle = () => new Promise((ok) => setTimeout(ok, 800));
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
const until = async (test) => { for (let i = 0; i < 600 && !test(); i++) await frames(1); return test(); };
await until(() => figure.classList.contains("is-built"));

// Where each part of the first row is, from left to right, by its series and side.
const parts = () => [...figure.querySelectorAll('rect.tablechart-piece[data-row="1"]:not([data-ghost])')]
	.map((part) => ({ series: part.dataset.series, side: part.dataset.side ?? "", x: Number(part.getAttribute("x")), end: Number(part.getAttribute("x")) + Number(part.getAttribute("width")) }))
	.sort((first, second) => first.x - second.x);
const zero = Number(figure.querySelector("line.tablechart-rule").getAttribute("x1"));
const totals = () => [...figure.querySelectorAll('.tablechart-value[data-kind="total"]')].map((total) => Number(total.dataset.value));
const ticks = [...figure.querySelectorAll(".tablechart-tick")].map((tick) => ({ value: Number(tick.dataset.value), text: tick.textContent }));

const before = parts();
const totalsBefore = totals();
const middleValue = figure.querySelector('.tablechart-value[data-row="1"][data-series="3"]');
const middlePlace = middleValue ? Number.parseFloat(middleValue.style.left) : null;
figure.querySelector('.tablechart-name[data-series="3"]').click();
await settle();
const middleOff = parts().filter((part) => part.series === "3").length;
const totalsMiddleOff = totals();
figure.querySelector('.tablechart-name[data-series="5"]').click();
await settle();
window.done = { before, zero, totalsBefore, middlePlace, middleOff, totalsMiddleOff, totalsVeryOff: totals(), ticks, width: Number(figure.querySelector("svg").viewBox.baseVal.width) };
`;

const result = await run(page(body, script), { port: 4617, cdpPort: 9617 });

const failures = [];
const check = (ok, text) => ok || failures.push(text);
const near = (first, second) => Math.abs(first - second) < 0.6;

// From left to right: Not at all, Not very, the left half of Somewhat, its right half, Important, Very.
const order = result.before.map((part) => part.series + part.side).join(" ");
check(order === "1 2 3left 3right 4 5", `The parts are not in the order of a diverging chart: ${order}.`);
const [, , leftHalf, rightHalf] = result.before;
check(leftHalf && near(leftHalf.end, result.zero) && rightHalf && near(rightHalf.x, result.zero), "The middle answer is not split at zero.");
check(leftHalf && rightHalf && near(leftHalf.end - leftHalf.x, rightHalf.end - rightHalf.x), "The two halves of the middle answer are not the same size.");
check(result.middlePlace !== null && near((result.middlePlace / 100) * result.width, result.zero), "The value of the middle answer is not in the middle of its halves.");

// The net share: the right side minus the left side, without the middle answer.
check(near(result.totalsBefore[0], 86) && near(result.totalsBefore[1], -38), `The totals are not the net shares 86 and -38, but ${result.totalsBefore.join(" and ")}.`);
check(result.middleOff === 0, `Turning off the middle answer left ${result.middleOff} of its halves.`);
check(near(result.totalsMiddleOff[0], 86) && near(result.totalsMiddleOff[1], -38), "Turning off the middle answer changed the totals.");
check(near(result.totalsVeryOff[0], 19) && near(result.totalsVeryOff[1], -46), `A series that is off still counts in the totals: ${result.totalsVeryOff.join(" and ")}.`);

// The scale reaches as far on both sides, and the numbers along it have no minus sign.
const values = result.ticks.map((tick) => tick.value);
check(near(Math.min(...values), -Math.max(...values)), `The scale is not as wide on both sides: from ${Math.min(...values)} to ${Math.max(...values)}.`);
check(result.ticks.length > 2 && result.ticks.every((tick) => !/[-−]/.test(tick.text)), "A number along the axis has a minus sign.");

if (failures.length) {
	for (const failure of failures) console.error(`✗ ${failure}`);
	process.exit(1);
}
console.log("✓ A diverging chart splits the middle answer at zero, stacks each side outwards, totals the net share, and toggles the middle answer as a whole.");
