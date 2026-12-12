// A scatter chart with more than 3,000 rows merges markers on the same spot; the tooltip of such a marker names two of the merged
// rows and counts the others.
//
//   node test/scatter-merge.test.mjs         test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const ROWS = 4000;

// Rows 0 to 3 (\`data-row\` 1 to 4) are on almost the same spot; the others are spread out.
const rowOf = (index) => {
	const [x, y] = index < 4 ? [50 + index * 0.001, 50] : [(index * 37) % 40, (index * 53) % 40];
	return `<tr><th>P${index}</th><td>${x}</td><td>${y}</td></tr>`;
};

const body = `
<figure id="chart" data-chart="scatter" data-chart-animate="false" data-chart-tooltip="true">
	<table>
		<thead><tr><th>Name</th><th>X</th><th>Y</th></tr></thead>
		<tbody>${Array.from({ length: ROWS }, (_, index) => rowOf(index)).join("")}</tbody>
	</table>
</figure>`;

const script = `
import { addType, init } from "/tablechart.mjs";
import { scatter } from "/tablechart-additional-types.mjs";
addType("scatter", scatter);
await init({ threshold: 0 });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
const figure = document.getElementById("chart");
for (let i = 0; i < 600 && !figure.querySelector('.tablechart-point[data-row="1"]'); i++) await frames(1);

const points = [...figure.querySelectorAll(".tablechart-point")];
const kept = points.filter((point) => ["1", "2", "3", "4"].includes(point.dataset.row)).map((point) => point.dataset.row);
const box = figure.querySelector('.tablechart-point[data-row="1"]').getBoundingClientRect();
figure.querySelector(".tablechart-plot").dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
await frames(5);
const tip = document.querySelector(".tablechart-tooltip:not([hidden])");
window.done = { count: points.length, kept, tip: tip?.textContent ?? "" };
`;

const result = await run(page(body, script), { port: 4641, cdpPort: 9641 });

const failures = [];
const check = checkerOf(failures);

check(result.count < 4000 && result.kept.join() === "1", `Rows 0 to 3 should share one marker, got markers for data-row ${result.kept.join(", ")} (${result.count} markers).`);
check(/P0/.test(result.tip) && /P1/.test(result.tip) && /P2/.test(result.tip) && !/P3\b/.test(result.tip) && /\+1/.test(result.tip), `The tooltip should name P0, P1 and P2 and count one more, got "${result.tip}".`);

if (failures.length) {
	for (const failure of failures) fail(failure);
	process.exit(1);
}
pass("On a scatter chart with 4,000 rows, markers on one spot merge, and the tooltip names two of the merged rows and counts the others.");
