// A diverging chart: the sides of zero, the split of the middle answer, the sum of each side only on request, a scale as wide on both sides, numbers
// along the axis without a minus sign, and a toggle that turns off both halves of the middle answer.
//
//   npm run test:diverging                   test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

// The order of the left side is from the middle outwards: "Not very" is next to zero, "Not at all" outside it.
const body = `
<figure id="plain" data-chart="diverging">
	<table>
		<thead><tr><th>Choice</th><th data-side="left">No</th><th>Yes</th></tr></thead>
		<tbody><tr><th>Taste</th><td>20</td><td>80</td></tr></tbody>
	</table>
</figure>
<figure id="chart" data-chart="diverging" data-chart-axis data-chart-legend="toggle" data-chart-values="all">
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
const plain = document.getElementById("plain");
await until(() => figure.classList.contains("is-built") && plain.classList.contains("is-built"));

// Places on the screen, so the published library (two halves of the middle answer) and 2.0 (one part across zero) compare.
const centre = (element) => { const box = element.getBoundingClientRect(); return box.left + box.width / 2; };
const shown = (element) => !element.hasAttribute("data-ghost") && !element.hasAttribute("data-hidden") && element.getBoundingClientRect().width > 0;
const parts = () => [...figure.querySelectorAll('rect:is(.tablechart-piece, .tablechart-bar)[data-row="1"]')].filter(shown)
	.map((part) => { const box = part.getBoundingClientRect(); return { series: part.dataset.series, x: box.left, end: box.right }; })
	.sort((first, second) => first.x - second.x);
const zero = centre(figure.querySelector(".tablechart-rule"));
const number = (text) => Number(text.replace("−", "-").replace(/[^\\d.-]/g, ""));
// A total has data-kind="total" in the published library, and no series in 2.0.
const totals = (chart = figure) => [...chart.querySelectorAll('.tablechart-value:not(.tablechart-probe):is([data-kind="total"], :not([data-series]))')].filter(shown)
	.map((total) => (total.dataset.value === undefined ? number(total.textContent) : Number(total.dataset.value)));
// A tick has no minus sign, so its value has the sign of its side of zero.
const ticks = [...figure.querySelectorAll(".tablechart-tick:not(.tablechart-probe)")].map((tick) => ({ value: tick.dataset.value === undefined ? Math.sign(centre(tick) - zero) * number(tick.textContent) : Number(tick.dataset.value), text: tick.textContent }));

const before = parts();
const totalsBefore = totals();
const middleValue = figure.querySelector('.tablechart-value[data-row="1"][data-series="3"]');
const middlePlace = middleValue ? centre(middleValue) : null;
figure.querySelector('[aria-pressed][data-series="3"]').click();
await settle();
const middleOffParts = parts();
const middleOff = middleOffParts.filter((part) => part.series === "3").length;
const totalsMiddleOff = totals();
figure.querySelector('[aria-pressed][data-series="5"]').click();
await settle();
// The sum of the left side goes before the left end of its bar, clear of the name of its row.
const leftOf = (element) => element.getBoundingClientRect();
const leftPlace = (() => {
	const totals = [...figure.querySelectorAll('.tablechart-value:not(.tablechart-probe):not([data-series])')].filter(shown).filter((total) => total.getBoundingClientRect().right < zero);
	const name = [...figure.querySelectorAll(".tablechart-name")].find((one) => one.textContent.trim() === "Packaging");
	const end = Math.min(...parts().map((part) => part.x));
	const total = totals.at(-1);
	return total && name ? { right: leftOf(total).right, end, nameRight: leftOf(name).right, left: leftOf(total).left } : null;
})();
window.done = { leftPlace, plainTotals: totals(plain), before, zero, totalsBefore, middlePlace, middleOff, middleOffParts, totalsMiddleOff, totalsVeryOff: totals(), ticks };
`;

const result = await run(page(body, script), { port: 4617, cdpPort: 9617 });

const failures = [];
const check = checkerOf(failures);
const near = (first, second) => Math.abs(first - second) < 0.6;

// From left to right: Not at all, Not very, Somewhat (in two halves or as one part), Important, Very.
const order = result.before.map((part) => part.series).filter((series, index, all) => series !== all[index - 1]).join(" ");
check(order === "1 2 3 4 5", `The parts are not in the order of a diverging chart: ${order}.`);
const middle = result.before.filter((part) => part.series === "3");
const [from, to] = [Math.min(...middle.map((part) => part.x)), Math.max(...middle.map((part) => part.end))];
// Within a pixel: parts are on whole pixels of the screen, so each side can move up to half a pixel.
check(middle.length && Math.abs((from + to) / 2 - result.zero) <= 1, "The middle answer is not split evenly at zero.");
check(result.middlePlace !== null && near(result.middlePlace, result.zero), "The value of the middle answer is not in the middle of its halves.");

check(result.plainTotals.length === 0, `Without data-chart-values, a diverging chart shows a net share: ${result.plainTotals.join(" and ")}.`);

// The sum of each side, without the middle answer: left and right of each row.
const same = (got, want) => got.length === want.length && want.every((value, index) => near(got[index], value));
check(same(result.totalsBefore, [3, 89, 58, 20]), `The totals are not the sums of the sides 3, 89, 58 and 20, but ${result.totalsBefore.join(", ")}.`);
const place = result.leftPlace;
check(place && place.right <= place.end && place.left > place.nameRight, `The sum of the left side is not between the name and the left end of its bar: ${JSON.stringify(place)}.`);
check(result.middleOff === 0, `Turning off the middle answer left ${result.middleOff} of its halves.`);
const innerLeft = result.middleOffParts.find((part) => part.series === "2");
const innerRight = result.middleOffParts.find((part) => part.series === "4");
check(innerLeft && innerRight && Math.abs(innerRight.x - innerLeft.end) < 0.5, `Without a middle answer, the two sides should meet at zero without a stack gap: left ends at ${innerLeft?.end}, right starts at ${innerRight?.x}.`);
check(same(result.totalsMiddleOff, [3, 89, 58, 20]), `Turning off the middle answer changed the totals: ${result.totalsMiddleOff.join(", ")}.`);
check(same(result.totalsVeryOff, [3, 22, 58, 12]), `A series that is off still counts in the totals: ${result.totalsVeryOff.join(", ")}.`);

// The scale reaches as far on both sides, and the numbers along it have no minus sign.
const values = result.ticks.map((tick) => tick.value);
check(near(Math.min(...values), -Math.max(...values)), `The scale is not as wide on both sides: from ${Math.min(...values)} to ${Math.max(...values)}.`);
check(result.ticks.length > 2 && result.ticks.every((tick) => !/[-−]/.test(tick.text)), "A number along the axis has a minus sign.");

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A diverging chart splits the middle answer at zero, stacks each side outwards, sums each side, and toggles the middle answer as a whole.");
