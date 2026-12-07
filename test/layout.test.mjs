// What every kind of chart draws, before and after a resize, against a snapshot made on this machine (fonts differ per machine).
//
//   npm run test:layout                      test the current build (run npm run build first)
//   node test/layout.test.mjs --update       save a new snapshot after an intended change
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, page, run } from "./browser.mjs";

const NAME = process.env.TABLECHART_FACTORY ? "layout-factory.txt" : "layout.txt";
const SNAPSHOT = join(ROOT, "test/snapshots", NAME);

const table = (rows, heads) => {
	const head = heads ? `<thead><tr><th></th>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead>` : "";
	const body = rows
		.map(([label, ...values]) => {
			const total = label.startsWith("*");
			return `<tr${total ? ' data-kind="total"' : ""}><th>${label.replace("*", "")}</th>${values.map((v) => `<td>${v}</td>`).join("")}</tr>`;
		})
		.join("");
	return `<table>${head}<tbody>${body}</tbody></table>`;
};
const figure = (attrs, content) => `<figure ${attrs}>${content}</figure>`;

const seasons = [["Spring", "58"], ["Summer", "72"], ["Autumn", "70"], ["Winter", "9"]];
const big = [["A", "12345.6"], ["B", "98765.4"], ["C", "5432.1"]];
const two = [["a", "12", "5"], ["b", "30", "9"], ["c", "18", "22"], ["d", "26", "14"]];
const three = [["a", "4", "6", "2"], ["b", "8", "3", "5"], ["c", "6", "7", "4"]];
const gaps = [["a", "12"], ["b", "30"], ["c", "18"], ["d", "n/a"], ["e", "25"], ["f", "25"], ["g", "40"]];
const long = [["Bramley seedling of the old orchard", "31.4"], ["Cox’s orange pippin", "27.8"], ["Discovery", "2.6"]];
const water = [["*Picked", "74.5"], ["Windfalls", "28.2"], ["Bruised", "-16.1"], ["Peelings", "-13.3"], ["*Pressed", "73.3"]];
const donut = [["Juiced", "38.2"], ["Eaten fresh", "18.1"], ["Sold whole", "12.4"], ["Composted", "0.8"]];
const notes = (html) => `<div class="chart-annotations">${html}</div>`;

const figures = [];
for (const kind of ["column", "bar"]) {
	figures.push(
		figure(`data-chart="${kind}"`, table(seasons)),
		figure(`data-chart="${kind}" data-chart-labels="inside"`, table(seasons)),
		figure(`data-chart="${kind}"`, table(big)),
		figure(`data-chart="${kind}"`, table(two, ["N", "S"])),
		figure(`data-chart="${kind}" data-chart-stack`, table(three, ["X", "Y", "Z"])),
		figure(`data-chart="${kind}"`, table(long))
	);
}
for (const kind of ["line", "area"]) {
	for (const shape of ["straight", "step", "smooth"]) {
		figures.push(
			figure(`data-chart="${kind}" data-chart-shape="${shape}"`, table(gaps)),
			figure(`data-chart="${kind}" data-chart-shape="${shape}"`, table(two, ["N", "S"])),
			figure(`data-chart="${kind}" data-chart-shape="${shape}" data-chart-stack`, table(three, ["X", "Y", "Z"]))
		);
	}
}
figures.push(
	figure('data-chart="line"', table(three, ["X", "Y", "Z"])),
	figure('data-chart="line" data-chart-legend', table(two, ["N", "S"])),
	figure('data-chart="line" data-chart-animate="grow"', table(two, ["N", "<b>S</b>"])),
	figure('data-chart="waterfall"', table(water)),
	figure('data-chart="donut"', table(donut)),
	figure('data-chart="column"', table(seasons) + notes('<span data-annotation="bracket" data-from="1" data-to="3">+24%</span>')),
	figure('data-chart="line"', table(seasons) + notes('<span data-annotation="trend" data-years="3"><span class="tablechart-caption">A year</span><span>+5%</span></span>')),
	figure('data-chart="column"', table([["a", "10"], ["b", "200"], ["c", "30"]]) + notes('<span data-annotation="axis-break" data-to="40"></span>')),
	figure('data-chart="column"', table([["a", "12", "9"], ["b", "15", "11"], ["c", "140", "120"]], ["A", "B"]) + notes('<span data-annotation="axis-break" data-from="20"></span>')),
	figure('data-chart="column"', table([["a", "12"], ["b", "140"]]) + notes('<span data-annotation="axis-break" data-from="20" data-mark="zigzag"></span>')),
	figure('data-chart="bar"', table([["North", "12"], ["South", "15"], ["West", "140"]]) + notes('<span data-annotation="axis-break" data-from="20"></span>')),
	figure('data-chart="bar"', table([["North", "12"], ["South", "15"], ["West", "140"]]) + notes('<span data-annotation="axis-break" data-from="20" data-mark="zigzag"></span>')),
	figure('data-chart="bar" data-chart-stack', table([["a", "12", "9"], ["b", "15", "11"], ["c", "140", "120"]], ["A", "B"]) + notes('<span data-annotation="axis-break" data-from="30"></span>')),
	figure('data-chart="bar"', table([["a", "12", "9"], ["b", "15", "11"], ["c", "140", "120"]], ["A", "B"]) + notes('<span data-annotation="axis-break" data-from="20"></span>'))
);

// Columns with a line over them, on one scale: one column series, close values whose numbers make room, and a group of columns.
const combo = (rows, heads) => table(rows, heads).replace(`<th>${heads.at(-1)}</th>`, `<th data-chart="line">${heads.at(-1)}</th>`);
figures.push(
	figure('data-chart="column" data-chart-axis', combo([["Jan", "67", "3"], ["Apr", "41", "10"], ["Jul", "74", "19"], ["Oct", "85", "12"]], ["Rain", "Heat"])),
	figure('data-chart="column"', combo([["Q1", "120", "110"], ["Q2", "130", "142"], ["Q3", "125", "128"], ["Q4", "150", "139"]], ["Budget", "Actual"])),
	figure('data-chart="column"', combo(three, ["X", "Y", "Aim"]))
);

// Two value axes: a line on the right over columns, below zero on the right only, two columns and a line, and two lines.
const right = (html, head) => html.replace(`<th data-chart="line">${head}</th>`, `<th data-chart="line" data-axis="right">${head}</th>`).replace(`<th>${head}</th>`, `<th data-axis="right">${head}</th>`);
figures.push(
	figure('data-chart="column" data-chart-grid', right(combo([["Jan", "67", "3.4"], ["Apr", "41", "9.9"], ["Jul", "74", "18.3"], ["Oct", "85", "11.0"]], ["Rain (mm)", "Heat (°C)"]), "Heat (°C)")),
	figure('data-chart="column"', right(combo([["Nov", "12", "0.8"], ["Jan", "48", "-4.3"], ["Mar", "30", "-0.2"]], ["Snow", "Heat"]), "Heat")),
	figure('data-chart="column" data-chart-grid', right(combo([["2021", "1200", "900", "25%"], ["2022", "1450", "1000", "31%"], ["2023", "1380", "1050", "24%"]], ["Sales", "Costs", "Margin"]), "Margin")),
	figure('data-chart="line"', right(table([["1", "320", "4100"], ["2", "410", "4900"], ["3", "610", "7400"]], ["Visitors", "Revenue"]), "Revenue"))
);

// Scatter charts, an additional type: a few points, a crowded cluster whose names do not all fit, bubbles in groups, and a narrow one.
const points = [["Apples", "12%", "3.4"], ["Quinces", "12%", "3.4"], ["Pears", "30%", "2.1"], ["Plums", "22%", "4.5"], ["Cherries", "41%", "n/a"]];
const cluster = Array.from({ length: 30 }, (_, i) => [`Variety ${i + 1}`, String(50 + ((i * 7) % 11)), String(2 + ((i * 5) % 9) / 10)]);
const bubbles = [["Orchard", "64", "3.1", "14", "Own"], ["Market", "41", "2.2", "6", "Own"], ["Shop", "22", "3.8", "2", "Bought"], ["Online", "70", "1.4", "9", "Bought"]];
const grouped = `<table><thead><tr><th></th><th>Reach</th><th>Score</th><th>Mentions</th><th data-group>Kind</th></tr></thead><tbody>${bubbles
	.map(([label, ...values]) => `<tr><th>${label}</th>${values.map((v) => `<td>${v}</td>`).join("")}</tr>`)
	.join("")}</tbody></table>`;
figures.push(
	figure('data-chart="scatter"', table(points, ["Reach", "Score"])),
	figure('data-chart="scatter" data-chart-grid data-chart-scale-x="0 100" data-chart-scale="1 2 3 4"', table(cluster, ["X", "Y"])),
	figure('data-chart="scatter"', grouped),
	figure('data-chart="scatter" style="width: 260px"', grouped)
);

// Reference lines: among names that are numbers, weighted by the values, and at a value on a column and a bar chart.
const counts = [["2", "1"], ["3", "4"], ["4", "2"], ["5", "0"], ["6", "3"]];
figures.push(
	figure('data-chart="column"', table(counts) + notes('<span data-annotation="reference" data-name="mean">Mean 4.0</span><span data-annotation="reference" data-name="median" data-line="dotted">Median 3.5</span>')),
	figure('data-chart="column"', table(seasons) + notes('<span data-annotation="reference" data-value="mean">Mean</span>')),
	figure('data-chart="bar"', table(seasons) + notes('<span data-annotation="reference" data-value="50">Target</span>'))
);

// A value axis and gridlines on the other types: off by default, added by the figure.
figures.push(
	figure('data-chart="column" data-chart-axis', table(seasons)),
	figure('data-chart="line" data-chart-axis data-chart-grid', table(two, ["N", "S"])),
	figure('data-chart="area" data-chart-grid', table(gaps)),
	figure('data-chart="bar" data-chart-axis data-chart-grid', table(long)),
	figure('data-chart="waterfall" data-chart-axis', table(water)),
	figure('data-chart="column" data-chart-axis data-chart-stack', table(three, ["X", "Y", "Z"])),
	figure('data-chart="column" data-chart-axis data-chart-scale="0 25 50 75 100"', table(seasons)),
	figure('data-chart="bar" data-chart-grid data-chart-scale="0 100"', table(seasons)),
	figure('data-chart="column" style="--tablechart-corner-radius: 6px"', table(seasons)),
	figure('data-chart="bar" style="--tablechart-corner-radius: 6px"', table([["a", "12"], ["b", "-4"]])),
	figure('data-chart="column" data-chart-stack style="--tablechart-corner-radius: 6px"', table(three, ["X", "Y", "Z"])),
	figure('data-chart="donut" style="--tablechart-corner-radius: 6px"', table(donut)),
	figure('data-chart="column" style="--tablechart-max-height: 150px; --tablechart-min-height: 120px"', table(seasons)),
	figure('data-chart="line" style="--tablechart-height: 180px"', table(seasons)),
	figure('data-chart="line" data-chart-values="last"', table(three, ["X", "Y", "Z"])),
	figure('data-chart="line" data-chart-values="first last"', table(gaps)),
	figure(`data-chart="line" data-chart-lines='[{"marker":"none"},{"marker":"diamond","open":true,"line":"dash-dot"}]'`, table(two, ["N", "S"])),
	// Crowded, with names at the ends: the last numbers go next to the names, and nothing is placed a line away from its point.
	figure('data-chart="line"', table(Array.from({ length: 48 }, (_, i) => [`m${i}`, (40 + 20 * Math.sin(i / 3) + i / 2).toFixed(1), (30 + 15 * Math.cos(i / 4)).toFixed(1)]), ["Apples", "Oranges"])),
	// Crowded columns: only the numbers of the largest values that are clear of the other columns.
	figure('data-chart="column"', table(Array.from({ length: 40 }, (_, i) => [`d${i + 1}`, String(400 + ((i * 7919) % 1250))])))
);

const script = `
import { addType, init } from "/tablechart.mjs";
import { scatter } from "/tablechart-additional-types.mjs";
addType("scatter", scatter);
const describe = () => [...document.querySelectorAll("figure")].map((figure, k) => {
	const svg = figure.querySelector("svg")?.outerHTML ?? "(no drawing)";
	const text = [...figure.querySelectorAll(".tablechart-value, .tablechart-name, .tablechart-badge, .tablechart-centre, .tablechart-categories span, .tablechart-tick, .tablechart-axis-title")]
		.map((node) => (node.getAttribute("style") ?? "") + " | " + (node.dataset.place ?? "") + (node.hasAttribute("data-left-out") ? " | left out" : "") + (node.dataset.more ? " | +" + node.dataset.more : ""));
	const plot = figure.querySelector(".tablechart-plot")?.getAttribute("style") ?? "";
	return ["#" + k + " " + figure.outerHTML.slice(0, figure.outerHTML.indexOf(">") + 1), svg, ...text, "plot: " + plot].join("\\n");
}).join("\\n\\n");
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await init({ threshold: 0, animate: false });
await frames(10);
const first = describe();
document.body.style.width = "420px";
await frames(10);
window.done = first + "\\n\\n===== after a resize to 420px =====\\n\\n" + describe();
`;

const output = await run(page(figures.join("\n"), script), { port: 4611, cdpPort: 9611 });

if (process.argv.includes("--update") || !existsSync(SNAPSHOT)) {
	mkdirSync(join(ROOT, "test/snapshots"), { recursive: true });
	writeFileSync(SNAPSHOT, output);
	console.log(`Saved the snapshot of ${figures.length} charts: test/snapshots/${NAME}`);
	process.exit(0);
}

const expected = readFileSync(SNAPSHOT, "utf8");
if (output === expected) {
	console.log(`✓ ${figures.length} charts draw as in the snapshot, before and after a resize.`);
	process.exit(0);
}

const got = output.split("\n");
const want = expected.split("\n");
const line = got.findIndex((text, i) => text !== want[i]);
const chart = [...want.slice(0, line + 1)].reverse().find((text) => text.startsWith("#"));
console.error(`✗ The drawing differs from the snapshot, first at line ${line + 1}, in chart ${chart?.split(" ")[0] ?? "?"}:`);
console.error(`  expected: ${(want[line] ?? "(nothing)").slice(0, 300)}`);
console.error(`  got:      ${(got[line] ?? "(nothing)").slice(0, 300)}`);
console.error("If the change is intended, save a new snapshot with: node test/layout.test.mjs --update");
process.exit(1);
