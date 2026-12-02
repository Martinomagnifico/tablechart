// How fast a chart with 1,000, 10,000 and 100,000 rows is ready. Fails on an error, or if 10,000 rows take more than 2 seconds.
// A scatter places names only up to 400 markers, so it is also measured with 400, where finding room for the names costs most.
//
//   npm test                                 build, then test
//   node test/speed.test.mjs                 test the current build
//   node test/speed.test.mjs --rows 20000    only these row counts
//   node test/speed.test.mjs --detail        also the time of each step
//   node test/speed.test.mjs --factory       the factory instead, after `node scripts/factory.mjs`
import { existsSync } from "node:fs";
import { join } from "node:path";
import { page, ROOT, run } from "./browser.mjs";

const argument = (name) => {
	const index = process.argv.indexOf(name);
	return index >= 0 ? process.argv[index + 1] : null;
};
const counts = (argument("--rows") ?? "1000,10000,100000").split(",").map(Number);
const detail = process.argv.includes("--detail");
const factory = process.argv.includes("--factory");
const kinds = ["line", "area", "column", "bar", ...(factory ? [] : ["scatter"])];
const NAMED = 400;
const BUDGET = { rows: 10_000, seconds: 2 };

if (factory && !existsSync(join(ROOT, "dist/tablechart-factory.js"))) {
	console.error("\n✗ The factory is not built: npm run build empties dist/. Run node scripts/factory.mjs first.\n");
	process.exit(1);
}

// The published library in its three steps.
const published = {
	setup: `
import { addType, build, defaultConfig, layout, prepare } from "/tablechart-core.mjs";
import { scatter } from "/tablechart-additional-types.mjs";
addType("scatter", scatter);
const config = { ...defaultConfig, animate: false, tooltip: false };
const name = "chart";`,
	steps: `
	let state;
	const table = await time(() => prepare([figure], config));
	const building = await time(() => { state = build(figure, config); });
	const placing = await time(() => layout(state, config));`,
};

// The factory: reading the table, then the build that waits until a chart is in view, at once and without motion.
const ofFactory = {
	setup: `
await new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: "/tablechart-factory.js", onload: ok, onerror: no })));
const media = window.matchMedia.bind(window);
window.matchMedia = (query) => (query.includes("prefers-reduced-motion") ? { matches: true, addEventListener() {} } : media(query));
const name = "factory";`,
	steps: `
	const table = await time(() => TablechartFactory.factory(figure));
	const building = await time(() => TablechartFactory.replayFactory(figure));
	const placing = await time(() => figure.getBoundingClientRect());
	figure.tablechart.destroy();`,
};

const library = factory ? ofFactory : published;

const script = `${library.setup}
const results = [];
const runs = ${JSON.stringify(counts)}.flatMap((rows) => ${JSON.stringify(kinds)}.map((kind) => [rows, kind]));
for (const [rows, kind] of [...runs, ...${JSON.stringify(factory ? [] : [[NAMED, "scatter"]])}]) {
	const figure = document.createElement("figure");
	figure.dataset[name] = kind;
	let body = "";
	for (let i = 0; i < rows; i++) {
		body += "<tr><th>" + i + "</th><td>" + (50 + 40 * Math.sin(i / 7) + (i % 13)).toFixed(1) + "</td>";
		// A scatter needs a second number, for the axis up.
		if (kind === "scatter") body += "<td>" + (i % 97).toFixed(1) + "</td>";
		body += "</tr>";
	}
	figure.innerHTML = "<table><tbody>" + body + "</tbody></table>";
	document.body.append(figure);

	const time = async (work) => { const start = performance.now(); await work(); return performance.now() - start; };
${library.steps}
	results.push({ rows, kind, table, building, placing });
	figure.remove();
	await new Promise((ok) => setTimeout(ok, 50));
}
window.done = results;
`;

// A dot every half second while Chrome works, so the wait shows. It stops before the results are printed.
const listed = counts.map((n) => n.toLocaleString("en"));
process.stdout.write(`\nTesting charts with ${listed.length > 1 ? `${listed.slice(0, -1).join(", ")} and ${listed.at(-1)}` : listed[0]} rows `);
const dots = setInterval(() => process.stdout.write("."), 500);
const stopDots = () => {
	clearInterval(dots);
	process.stdout.write(" done\n");
};

let results;
try {
	// The stylesheet of the published library has the same class names as the factory.
	const html = page("", script);
	results = await run(factory ? html.replace("/tablechart.css", "/tablechart-factory.css") : html, { port: 4612, cdpPort: 9612, timeout: 900_000 });
	stopDots();
} catch (error) {
	stopDots();
	console.error(`\n✗ ${error.message}\n`);
	process.exit(1);
}

const name = (kind) => kind[0].toUpperCase() + kind.slice(1);
const rows = (n) => `${n.toLocaleString("en")} rows`;
const seconds = (ms) => (ms < 10_000 ? `${(ms / 1000).toFixed(2)} s` : `${(ms / 1000).toFixed(1)} s`);
const total = (r) => r.table + r.building + r.placing;
const cell = 14;

console.log(`\nHow fast a chart${factory ? " of the factory" : ""} is ready, in Chrome on this machine:`);
console.log("reading the table, building the chart, and its first layout.\n");
console.log(`  ${"".padEnd(8)}${counts.map((n) => rows(n).padStart(cell)).join("")}`);
for (const kind of kinds) {
	const times = counts.map((n) => results.find((r) => r.kind === kind && r.rows === n));
	console.log(`  ${name(kind).padEnd(8)}${times.map((r) => seconds(total(r)).padStart(cell)).join("")}`);
}
const named = results.find((r) => r.kind === "scatter" && r.rows === NAMED && !counts.includes(NAMED));
if (named) console.log(`\n  A scatter with ${rows(NAMED)}, each with its name: ${seconds(total(named))}`);

if (detail) {
	console.log("\nEach step:\n");
	for (const r of results) {
		console.log(`  ${name(r.kind).padEnd(8)}${rows(r.rows).padStart(cell)}   table ${seconds(r.table)}, build ${seconds(r.building)}, layout ${seconds(r.placing)}`);
	}
}

const measured = results.filter((r) => r.rows === BUDGET.rows);
const slow = measured.filter((r) => total(r) > BUDGET.seconds * 1000);
console.log("");
if (!measured.length) {
	console.log(`(No charts with ${rows(BUDGET.rows)} were measured, so there is no pass or fail.)\n`);
} else if (slow.length) {
	console.error(`✗ With ${rows(BUDGET.rows)}, ${slow.map((r) => `${name(r.kind)} took ${seconds(total(r))}`).join(", ")}: more than ${BUDGET.seconds} seconds.\n`);
	process.exit(1);
} else {
	console.log(`✓ Every chart with ${rows(BUDGET.rows)} was ready within ${BUDGET.seconds} seconds.\n`);
}
