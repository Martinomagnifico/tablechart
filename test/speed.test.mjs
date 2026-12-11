// How fast a chart with 1,000, 10,000 and 100,000 rows is ready. Fails on an error, or if 10,000 rows take more than 2 seconds.
// The additional types (scatter, candlestick and diverging) are measured too, and columns and bars with patterns. A scatter places
// names only up to 400 markers, so it is also measured with 400, where finding room for the names costs most.
//
//   npm test                                 build, then test
//   node test/speed.test.mjs                 test the current build
//   node test/speed.test.mjs --rows 20000    only these row counts
//   node test/speed.test.mjs --detail        also the time of each step
//   node test/speed.test.mjs --no-pdf        without the report made into a PDF (see speed-pdf.mjs)
import { page, run } from "./browser.mjs";
import { counted, fail, green, pass } from "./report.mjs";
import { reportPdfs } from "./speed-pdf.mjs";

const say = (text) => console.log(green(text));
const write = (text) => process.stdout.write(green(text));

const argument = (name) => {
	const index = process.argv.indexOf(name);
	return index >= 0 ? process.argv[index + 1] : null;
};
const counts = (argument("--rows") ?? "1000,10000,100000").split(",").map(Number);
const detail = process.argv.includes("--detail");
const kinds = ["line", "area", "column", "bar", "column patterns", "bar patterns", "scatter", "candlestick", "diverging"];
const NAMED = 400;
const BUDGET = { rows: 10_000, seconds: 2 };

// Reading the table and making the chart, then the build that waits until a chart is in view, at once and without motion.
const library = {
	setup: `
import { addType, create, usePatterns } from "/tablechart.mjs";
import { candlestick, diverging, scatter } from "/tablechart-additional-types.mjs";
import { patterns } from "/tablechart-patterns.mjs";
usePatterns(patterns);
addType("scatter", scatter);
addType("candlestick", candlestick);
addType("diverging", diverging);
const media = window.matchMedia.bind(window);
window.matchMedia = (query) => (query.includes("prefers-reduced-motion") ? { matches: true, addEventListener() {} } : media(query));
const name = "chart";`,
	steps: `
	const table = await time(() => create(figure, { animate: false, tooltip: false }));
	const building = await time(() => figure.tablechart.replay());
	const placing = await time(() => figure.getBoundingClientRect());
	figure.tablechart.destroy();`,
};

const script = `${library.setup}
const results = [];

// A candlestick has an open, a high, a low and a close; a diverging chart has series on both sides of zero, with a neutral one.
// A chart with patterns has two series, each with its own pattern.
const heads = {
	patterns: "<thead><tr><th></th><th>First</th><th>Second</th></tr></thead>",
	candlestick: "<thead><tr><th></th><th>Open</th><th>High</th><th>Low</th><th>Close</th></tr></thead>",
	diverging: '<thead><tr><th></th><th data-side="left">No</th><th data-side="left">Hardly</th><th data-side="middle">Neutral</th><th>Some</th><th>Yes</th></tr></thead>',
};
const cell = (value) => "<td>" + value.toFixed(1) + "</td>";
const cellsOf = (kind, value, i) => {
	if (kind === "patterns") return cell(value) + cell(value / 2 + (i % 5));
	// A scatter needs a second number, for the axis up.
	if (kind === "scatter") return cell(value) + cell(i % 97);
	if (kind === "candlestick") {
		const close = value + ((i % 9) - 4);
		return cell(value) + cell(Math.max(value, close) + 2 + (i % 3)) + cell(Math.min(value, close) - 2 - (i % 4)) + cell(close);
	}
	if (kind === "diverging") {
		const shares = [5 + (i % 7), 10 + (i % 11), 15 + (i % 5), 30 + (i % 13), 20 + (i % 9)];
		return shares.map(cell).join("");
	}
	return cell(value);
};
const runs = ${JSON.stringify(counts)}.flatMap((rows) => ${JSON.stringify(kinds)}.map((kind) => [rows, kind]));
for (const [rows, kind] of [...runs, ...${JSON.stringify([[NAMED, "scatter"]])}]) {
	const figure = document.createElement("figure");
	const [type, extra] = kind.split(" ");
	figure.dataset[name] = type;
	if (extra) figure.setAttribute("data-chart-patterns", "");
	const cells = extra ?? type;
	let body = "";
	for (let i = 0; i < rows; i++) {
		const value = 50 + 40 * Math.sin(i / 7) + (i % 13);
		body += "<tr><th>" + i + "</th>" + cellsOf(cells, value, i) + "</tr>";
	}
	figure.innerHTML = "<table>" + (heads[cells] ?? "") + "<tbody>" + body + "</tbody></table>";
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
write(`\nTesting charts with ${listed.length > 1 ? `${listed.slice(0, -1).join(", ")} and ${listed.at(-1)}` : listed[0]} rows `);
const dots = setInterval(() => write("."), 500);
const stopDots = () => {
	clearInterval(dots);
	write(" done\n");
};

let results;
try {
	results = await run(page("", script), { port: 4612, cdpPort: 9612, timeout: 900_000 });
	stopDots();
} catch (error) {
	stopDots();
	console.error("");
	fail(`${error.message}\n`);
	process.exit(1);
}

const name = (kind) => kind[0].toUpperCase() + kind.slice(1).replace(" ", " + ");
const rows = (n) => `${n.toLocaleString("en")} rows`;
const seconds = (ms) => (ms < 10_000 ? `${(ms / 1000).toFixed(2)} s` : `${(ms / 1000).toFixed(1)} s`);
const total = (r) => r.table + r.building + r.placing;
const width = 14;

say("\nHow fast a chart is ready, in Chrome on this machine:");
say("reading the table, building the chart, and its first layout.\n");
say(`  ${"".padEnd(19)}${counts.map((n) => rows(n).padStart(width)).join("")}`);
for (const kind of kinds) {
	const times = counts.map((n) => results.find((r) => r.kind === kind && r.rows === n));
	say(`  ${name(kind).padEnd(19)}${times.map((r) => seconds(total(r)).padStart(width)).join("")}`);
}
const named = results.find((r) => r.kind === "scatter" && r.rows === NAMED && !counts.includes(NAMED));
if (named) say(`\n  A scatter with ${rows(NAMED)}, each with its name: ${seconds(total(named))}`);

if (detail) {
	say("\nEach step:\n");
	for (const r of results) {
		say(`  ${name(r.kind).padEnd(19)}${rows(r.rows).padStart(width)}   table ${seconds(r.table)}, build ${seconds(r.building)}, layout ${seconds(r.placing)}`);
	}
}

const measured = results.filter((r) => r.rows === BUDGET.rows);
const slow = measured.filter((r) => total(r) > BUDGET.seconds * 1000);
console.log("");
if (!measured.length) {
	say(`(No charts with ${rows(BUDGET.rows)} were measured, so there is no pass or fail.)\n`);
} else if (slow.length) {
	fail(`With ${rows(BUDGET.rows)}, ${slow.map((r) => `${name(r.kind)} took ${seconds(total(r))}`).join(", ")}: more than ${BUDGET.seconds} seconds.`);
	process.exitCode = 1;
} else {
	counted(measured.length);
	pass(`Every chart with ${rows(BUDGET.rows)} was ready within ${BUDGET.seconds} seconds.`);
}

if (!process.argv.includes("--no-pdf") && !(await reportPdfs())) process.exitCode = 1;
