// Chart options menu: global/per-figure configuration, table toggle, CSV export from transformed tables,
// dynamic SVG download items via useSvg(), keyboard navigation, and exclusion from exported SVG.
//
//   npm run test:menu                    test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const body = `
<figure id="default-menu" data-chart="column" data-chart-stack data-chart-patterns data-chart-legend>
	<figcaption><b>Quarterly harvest</b><br><span>Kilos, by orchard</span></figcaption>
	<table>
		<thead><tr><th>Quarter</th><th>North</th><th>South</th></tr></thead>
		<tbody><tr><th>Q1</th><td>34</td><td>26</td></tr><tr><th>Q2</th><td>48</td><td>32</td></tr></tbody>
	</table>
</figure>

<figure id="off-menu" data-chart="column" data-chart-menu="false">
	<figcaption><b>No menu</b></figcaption>
	<table><tbody><tr><th>A</th><td>10</td></tr><tr><th>B</th><td>20</td></tr></tbody></table>
</figure>

<figure id="subset-menu" data-chart="column" data-chart-menu="csv svg">
	<figcaption><b>Subset</b></figcaption>
	<table><tbody><tr><th>A</th><td>10</td></tr><tr><th>B</th><td>20</td></tr></tbody></table>
</figure>

<figure id="replay-menu" data-chart="column" data-chart-menu="csv replay">
	<figcaption><b>Replay first</b></figcaption>
	<table><tbody><tr><th>A</th><td>10</td></tr><tr><th>B</th><td>20</td></tr></tbody></table>
</figure>

<figure id="replay-only" data-chart="column" data-chart-menu="replay">
	<figcaption><b>Replay only</b></figcaption>
	<table><tbody><tr><th>A</th><td>10</td></tr><tr><th>B</th><td>20</td></tr></tbody></table>
</figure>

<figure id="always-table" data-chart="column" data-chart-table="always">
	<figcaption><b>Always table</b></figcaption>
	<table><tbody><tr><th>A</th><td>10</td></tr><tr><th>B</th><td>20</td></tr></tbody></table>
</figure>

<figure id="json-source" data-chart="column" data-chart-src="data:application/json,%5B%7B%22k%22%3A%22Jan%22%2C%22v%22%3A12%7D%2C%7B%22k%22%3A%22Feb%22%2C%22v%22%3A19%7D%5D" data-chart-transform="pairs">
	<figcaption><b>From JSON</b></figcaption>
	<table><thead><tr><th>Month</th><th>Value</th></tr></thead></table>
</figure>
`;

const script = `
import { init, usePatterns, useSvg } from "/tablechart.mjs";
import { patterns } from "/tablechart-patterns.mjs";
import { svg, toSvg } from "/tablechart-svg.mjs";

usePatterns(patterns);
await init({
	threshold: 0,
	animate: false,
	menu: true,
	transforms: {
		pairs: (rows) => rows.map((row) => ({ label: row.k, value: row.v })),
	},
});
for (let i = 0; i < 4; i++) await new Promise((ok) => requestAnimationFrame(ok));

const actionsOf = (id) => {
	const fig = document.getElementById(id);
	const btn = fig.querySelector(".tablechart-menu-button");
	if (!btn) return null;
	btn.click();
	const items = [...fig.querySelectorAll('.tablechart-menu-list [role="menuitem"]')].map((el) => ({ action: el.dataset.action, label: el.innerText }));
	btn.click();
	return items;
};

// The items are in the page before the menu opens, with translation keys, for a page translator or a translation script.
const closedItems = [...document.querySelectorAll('#default-menu .tablechart-menu-list [role="menuitem"]')];
const keysBeforeOpen = closedItems.flatMap((item) => [...item.querySelectorAll("[data-i18n]")].map((span) => span.getAttribute("data-i18n")));
const buttonKey = document.querySelector("#default-menu .tablechart-menu-button [data-i18n]")?.getAttribute("data-i18n");

// Before useSvg(): no SVG actions appear.
const beforeSvg = actionsOf("default-menu");
const offMenu = actionsOf("off-menu");
const alwaysTable = actionsOf("always-table");

// Register SVG exporter AFTER init(): menus pick up SVG actions dynamically.
useSvg(svg);
const afterSvg = actionsOf("default-menu");
const subsetAfterSvg = actionsOf("subset-menu");

// Table toggle: flips data-menu-table, makes table visible, updates label to Hide data table.
const defFig = document.getElementById("default-menu");
const defBtn = defFig.querySelector(".tablechart-menu-button");
defBtn.click();
defFig.querySelector('[data-action="table"]').click();
const tableShownAttr = defFig.hasAttribute("data-menu-table");
const tableClipShown = getComputedStyle(defFig.querySelector("table")).clipPath;
const labelWhileOpen = actionsOf("default-menu").find((item) => item.action === "table")?.label;
defBtn.click();
defFig.querySelector('[data-action="table"]').click();
const tableHiddenAgain = !defFig.hasAttribute("data-menu-table");

// Intercept downloads for CSV (from JSON-transformed table!), full SVG and plot-only SVG.
const downloads = [];
const origCreate = URL.createObjectURL;
const origClick = HTMLAnchorElement.prototype.click;
let lastBlob = null;
URL.createObjectURL = (blob) => {
	lastBlob = blob;
	return "blob:menu-test";
};
HTMLAnchorElement.prototype.click = function () {
	downloads.push({ filename: this.download, type: lastBlob?.type, blob: lastBlob });
};

const jsonFig = document.getElementById("json-source");
jsonFig.querySelector(".tablechart-menu-button").click();
jsonFig.querySelector('[data-action="csv"]').click();

defBtn.click();
defFig.querySelector('[data-action="svg"]').click();

defBtn.click();
defFig.querySelector('[data-action="plot"]').click();

URL.createObjectURL = origCreate;
HTMLAnchorElement.prototype.click = origClick;

const downloadTexts = await Promise.all(
	downloads.map(async (entry) => ({
		filename: entry.filename,
		type: entry.type,
		text: await entry.blob.text(),
	})),
);

// Keyboard navigation: ArrowDown opens & focuses first item, ArrowDown moves to second, Escape closes & returns focus.
defBtn.focus();
defBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
const firstFocused = document.activeElement?.dataset?.action ?? null;
document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
const secondFocused = document.activeElement?.dataset?.action ?? null;
document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
const closedOnEscape = defFig.querySelector(".tablechart-menu-list").hidden && document.activeElement === defBtn;

// The items are not in the Tab order; ArrowUp on the button goes to the last item, and Tab closes the menu.
defBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
const lastFocused = document.activeElement?.dataset?.action ?? null;
const outOfTabOrder = [...defFig.querySelectorAll('[role="menuitem"]')].every((item) => item.tabIndex === -1);
document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
const closedOnTab = defFig.querySelector(".tablechart-menu-list").hidden;

// Replay comes first in a menu, and as the only action the button builds the chart again without a menu.
const replays = [];
for (const id of ["replay-menu", "replay-only"]) {
	const fig = document.getElementById(id);
	const own = fig.tablechart.replay;
	fig.tablechart.replay = () => {
		replays.push(id);
		own();
	};
}
const replayMenu = actionsOf("replay-menu");
const replayFig = document.getElementById("replay-menu");
replayFig.querySelector(".tablechart-menu-button").click();
replayFig.querySelector('[data-action="replay"]').click();
const onlyButton = document.getElementById("replay-only").querySelector(".tablechart-menu-button");
const replayOnly = {
	label: onlyButton?.textContent,
	popup: onlyButton?.hasAttribute("aria-haspopup"),
	list: Boolean(document.getElementById("replay-only").querySelector(".tablechart-menu-list")),
};
onlyButton?.click();

// Exported SVG must not include menu chrome.
const exported = toSvg(defFig);

window.done = {
	beforeSvg,
	offMenu,
	alwaysTable,
	afterSvg,
	subsetAfterSvg,
	tableShownAttr,
	tableClipShown,
	labelWhileOpen,
	tableHiddenAgain,
	downloadTexts,
	firstFocused,
	secondFocused,
	closedOnEscape,
	lastFocused,
	outOfTabOrder,
	closedOnTab,
	replayMenu,
	keysBeforeOpen,
	buttonKey,
	replayOnly,
	replays,
	svgHasMenuText: exported.includes("Chart options") || exported.includes("Download CSV"),
};
`;

const result = await run(page(body, script), { port: 4640, cdpPort: 9640 });

const failures = [];
const check = checkerOf(failures);

check(
	result.beforeSvg?.map((item) => item.action).join(",") === "table,csv",
	`Before useSvg(), menu should only have table and csv, got ${JSON.stringify(result.beforeSvg)}.`,
);
check(result.offMenu === null, `data-chart-menu="false" should disable the menu even when global menu is true.`);
check(
	result.alwaysTable?.map((item) => item.action).join(",") === "csv",
	`When data-chart-table="always", Show data table should be omitted, got ${JSON.stringify(result.alwaysTable)}.`,
);
check(
	result.afterSvg?.map((item) => item.action).join(",") === "table,csv,svg,plot" &&
		result.afterSvg?.find((item) => item.action === "plot")?.label === "Download SVG (chart only)",
	`After useSvg(), menu should include svg and chart-only svg actions, got ${JSON.stringify(result.afterSvg)}.`,
);
check(
	result.subsetAfterSvg?.map((item) => item.action).join(",") === "csv,svg",
	`data-chart-menu="csv svg" should show only csv and svg, got ${JSON.stringify(result.subsetAfterSvg)}.`,
);
check(result.tableShownAttr && result.tableClipShown === "none", `Show data table should unclip the table (clipPath=${result.tableClipShown}).`);
check(result.labelWhileOpen === "Hide data table" && result.tableHiddenAgain, `Table toggle label/state failed (${result.labelWhileOpen}).`);

const [csvDl, svgDl, plotDl] = result.downloadTexts;
check(
	csvDl?.filename === "from-json.csv" && csvDl.text.includes("Month,Value") && csvDl.text.includes("Jan,12") && csvDl.text.includes("Feb,19"),
	`JSON-transformed CSV download wrong: ${JSON.stringify(csvDl)}.`,
);
check(
	svgDl?.filename === "quarterly-harvest-kilos-by-orchard.svg" && svgDl.text.includes("Quarterly harvest") && svgDl.text.includes("<svg"),
	`Full SVG download wrong: ${svgDl?.filename}.`,
);
check(
	plotDl?.filename === "quarterly-harvest-kilos-by-orchard-chart.svg" && !plotDl.text.includes("<title>") && !plotDl.text.includes("Quarterly harvest"),
	`Chart-only SVG download should omit title: ${plotDl?.filename}.`,
);
check(result.firstFocused === "table" && result.secondFocused === "csv" && result.closedOnEscape, `Keyboard navigation failed (${result.firstFocused}, ${result.secondFocused}, ${result.closedOnEscape}).`);
check(
	result.keysBeforeOpen.join() === "tablechart-menu-show-table,tablechart-menu-hide-table,tablechart-menu-csv" && result.buttonKey === "tablechart-menu-button",
	`Menu texts should exist before opening, with keys, got ${JSON.stringify([result.keysBeforeOpen, result.buttonKey])}.`,
);
check(
	result.replayMenu?.map((item) => item.action).join(",") === "replay,csv" && result.replayMenu[0].label === "Build again",
	`data-chart-menu="csv replay" should put Build again first, got ${JSON.stringify(result.replayMenu)}.`,
);
check(
	result.replayOnly.label === "Build again" && !result.replayOnly.popup && !result.replayOnly.list,
	`data-chart-menu="replay" should be one reload button without a menu, got ${JSON.stringify(result.replayOnly)}.`,
);
check(result.replays.join(",") === "replay-menu,replay-only", `Build again should call replay(), got ${JSON.stringify(result.replays)}.`);
check(result.lastFocused === "plot" && result.outOfTabOrder && result.closedOnTab, `Arrow keys and Tab failed (${result.lastFocused}, ${result.outOfTabOrder}, ${result.closedOnTab}).`);
check(!result.svgHasMenuText, `Exported SVG should not include menu UI text.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("Chart menu toggles the data table, exports transformed CSV, adds SVG actions via useSvg(), and supports keyboard navigation.");
