// A legend with toggles: a press turns a series off and on, the scale fits what is left, and the last series stays on.
//
//   npm run test:toggle                      test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const rows = [["Jan", 67, 30, 120], ["Feb", 56, 35, 140], ["Mar", 53, 32, 180]];
const table = `<table><thead><tr><th>Month</th><th>Rain</th><th>Sun</th><th>Visitors</th></tr></thead><tbody>${rows
	.map((row) => `<tr><th>${row[0]}</th><td>${row[1]}</td><td>${row[2]}</td><td>${row[3]}</td></tr>`)
	.join("")}</tbody></table>`;
const body = `
<figure id="line" data-chart="line" data-chart-axis data-chart-legend="toggle">${table}</figure>
<figure id="grouped" data-chart="column" data-chart-legend="toggle">${table}</figure>
<figure id="plain" data-chart="column">${table}</figure>
<figure id="stack" data-chart="column" data-chart-stack data-chart-legend="toggle">${table}</figure>
<figure id="trees" data-chart="column" data-chart-legend="toggle" style="width: 320px"><table><thead><tr><th>Branch</th><th>Apples</th><th data-group>Tree</th></tr></thead><tbody>${[[1, 3, "Old"], [2, 7, "Young"], [3, 12, "Old"], [4, 9, "Young"], [5, 6, "Old"], [6, 2, "Young"]]
	.map((row) => `<tr><th>${row[0]}</th><td>${row[1]}</td><td>${row[2]}</td></tr>`)
	.join("")}</tbody></table></figure>
<figure id="donut" data-chart="donut" data-chart-legend="toggle" data-chart-animate="false" style="width: 480px"><table><tbody>${[["Juiced", 38.2], ["Eaten fresh", 18.1], ["Sold whole", 12.4], ["Composted", 5.8]]
	.map((row) => `<tr><th>${row[0]}</th><td>${row[1]}</td></tr>`)
	.join("")}</tbody></table></figure>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0 });
const figure = (id) => document.getElementById(id);
// Long enough for the marks to move and the copies of what is gone to fade out.
const settle = () => new Promise((ok) => setTimeout(ok, 800));
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
const until = async (test) => { for (let i = 0; i < 600 && !test(); i++) await frames(1); return test(); };
// A name in the legend that turns its series off and on; the value of a tick, from its attribute or its text.
const name = (id, s) => figure(id).querySelector('[aria-pressed][data-series="' + s + '"]');
const top = (id) => Math.max(...[...figure(id).querySelectorAll(".tablechart-tick:not(.tablechart-probe)")].map((tick) => Number(tick.dataset.value ?? tick.textContent.replace(/[^\\d.-]/g, ""))));
const hidden = (element) => element.dataset.place === "none" || element.hasAttribute("data-hidden");
await until(() => figure("line").classList.contains("is-built") && figure("grouped").classList.contains("is-built"));
const before = top("line");
const pressedName = name("line", 3);
pressedName.click();
await settle();
const after = top("line");
const pressed = name("line", 3).getAttribute("aria-pressed");
const offLabels = [...figure("line").querySelectorAll('.tablechart-value[data-series="3"]')].every(hidden);
// The focus goes back to the name, or the name was not made again, as a native button keeps its focus.
const focused = document.activeElement === name("line", 3) || pressedName === name("line", 3);
const shown = figure("line").classList.contains("is-shown");
// Enter on a native button is a click; a name of another element listens to the key itself.
if (name("line", 1).tagName === "BUTTON") name("line", 1).click();
else name("line", 1).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
await frames(2);
name("line", 2).click();
await frames(2);
const lastStays = name("line", 2).getAttribute("aria-pressed");
name("grouped", 1).click();
await settle();
const groupBars = new Set([...figure("grouped").querySelectorAll(".tablechart-bar")].filter((bar) => !hidden(bar)).map((bar) => bar.getAttribute("data-series"))).size;
const plainButtons = figure("plain").querySelectorAll('[role="button"]').length;

// The numbers inside the parts of a stack, with every series on and with one left.
figure("stack").scrollIntoView();
await until(() => figure("stack").classList.contains("is-built"));
const insideStack = () => [...figure("stack").querySelectorAll('.tablechart-value[data-place="inside"]')].filter((value) => !hidden(value)).length;
const partsBefore = insideStack();
name("stack", 2).click();
name("stack", 3).click();
await settle();
const partsAlone = insideStack();

// While a group goes, the names that stay keep their line: the chart does not get taller for a moment.
figure("trees").scrollIntoView();
await until(() => figure("trees").classList.contains("is-built"));
const treeHeight = figure("trees").offsetHeight;
[...figure("trees").querySelectorAll('[aria-pressed]')].find((legendName) => legendName.textContent.trim() === "Old").click();
let tallest = treeHeight;
for (let frame = 0; frame < 40; frame++) { await frames(1); tallest = Math.max(tallest, figure("trees").offsetHeight); }

// Toggling slices on a donut keeps the ring radius steady across subsets, down to a single slice.
figure("donut").scrollIntoView();
await until(() => figure("donut").classList.contains("is-built"));
const outerOf = () => {
	const d = figure("donut").querySelector(".tablechart-slice")?.getAttribute("d") ?? "";
	const match = /A([\\d.]+),/.exec(d);
	return match ? Number(match[1]) : 0;
};
const donutBefore = outerOf();
name("donut", 4).click();
await frames(2);
const donutWithoutTop = outerOf();
name("donut", 2).click();
name("donut", 3).click();
await frames(2);
const donutSingle = outerOf();

window.done = { before, after, pressed, offLabels, focused, shown, keyed: name("line", 1).getAttribute("aria-pressed"), lastStays, groupBars, plainButtons, partsBefore, partsAlone, treeHeight, tallest, donutBefore, donutWithoutTop, donutSingle };
`;

const result = await run(page(body, script), { port: 4615, cdpPort: 9615 });

const failures = [];
const check = checkerOf(failures);
check(result.before >= 120 && result.after < 120, `The scale did not fit what is left: its top went from ${result.before} to ${result.after}.`);
check(result.pressed === "false", "A pressed name did not say that its series is off.");
check(result.offLabels, "A series that is off still shows numbers.");
check(result.focused, "The focus did not go back to the name that was pressed.");
check(result.shown, "The chart did not stay shown after a toggle.");
check(result.keyed === "false", "Enter on a name did not turn its series off.");
check(result.lastStays === "true", "The last series that is on could be turned off.");
check(result.groupBars === 2, `A group did not close up: it has bars of ${result.groupBars} series.`);
check(result.partsBefore > 0 && result.partsAlone === 0, `With one series left, a stack should show only its totals: it had ${result.partsBefore} numbers inside, and then ${result.partsAlone}.`);
check(result.tallest === result.treeHeight, `While a group went off, the chart grew from ${result.treeHeight}px to ${result.tallest}px: the names that went took a line of their own.`);
check(result.plainButtons === 0, 'A chart without data-chart-legend="toggle" has toggles.');
check(
	result.donutBefore > 100 && Math.abs(result.donutWithoutTop - result.donutBefore) < 0.05 && Math.abs(result.donutSingle - result.donutBefore) < 0.05,
	`Toggling slices changed the donut radius: full=${result.donutBefore}, without top=${result.donutWithoutTop}, single=${result.donutSingle}.`,
);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A legend with toggles turns series off and on, the scale fits what is left, and the last series stays on.");
