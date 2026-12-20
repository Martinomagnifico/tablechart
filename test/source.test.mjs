// Data from a file or API: JSON and CSV, a transform turns other data into rows, and data that cannot load gives a message instead of a chart.
//
//   npm run test:source                      test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const json = (value) => `data:application/json,${encodeURIComponent(JSON.stringify(value))}`;
const head = "<table><thead><tr><th>Month</th><th>Rain</th></tr></thead></table>";

const rows = json([{ label: "Jan", value: 67 }, { label: "Feb", value: 56 }]);
const other = json({ daily: { time: ["Jan", "Feb", "Mar"], rain: [67, 56, 53] } });
const uneven = json([{ label: "Jan", values: [67, 3] }, { label: "Feb", value: 56 }]);

const csv = (text) => `data:text/csv,${encodeURIComponent(text)}`;
const quoted = csv('# Source: the orchard\r\n#\r\n"Grower",Apples,"Pears, ripe"\r\n"Smith, J.",1.50,NA\r\n"The ""old"" farm",1.2e-2,.5\r\n\r\n');
const semicolons = csv("Jaar;Regen\n2024;1,5\n2025;2,25");
const tabs = csv("id\tyear\tsite\ttemp\n1\t2024\tA\t11\n2\t2025\tA\t12");
const page404 = csv("<!DOCTYPE html>\n<html>\n<body>404</body>");
const bare = (id, attributes) => `<figure id="${id}" data-chart="column" ${attributes}><figcaption>${id}</figcaption></figure>`;

const figure = (id, attributes) => `<figure id="${id}" data-chart="column" ${attributes}><figcaption>${id}</figcaption>${head}</figure>`;
const body = [
	figure("plain", `data-chart-src="${rows}"`),
	figure("transformed", `data-chart-src="${other}" data-chart-transform="perMonth"`),
	figure("unknown", `data-chart-src="${rows}" data-chart-transform="nothing"`),
	figure("missing", `data-chart-src="/missing.json"`),
	figure("wrong", `data-chart-src="${other}" data-chart-transform="broken"`),
	figure("uneven", `data-chart-src="${uneven}"`),
	bare("quoted", `data-chart-src="${quoted}"`),
	bare("semicolons", `data-chart-src="${semicolons}"`),
	bare("tabs", `data-chart-src="${tabs}" data-chart-transform="columns"`),
	bare("byname", `data-chart-src="/apples.csv"`),
	bare("nocsv", `data-chart-src="${page404}"`),
	bare("unevencsv", `data-chart-src="${csv("Year,Rain\n2024,1\n2025,2,3")}"`),
].join("");

const script = `
import { init } from "/tablechart.mjs";
const perMonth = (data) => data.daily.time.map((label, index) => ({ label, value: data.daily.rain[index] }));
const broken = () => "text";
const columns = (rows) => rows.map(([, year, , temp]) => [year, temp]);
// The server of the tests has no files: a raw file on GitHub, with the type of plain text.
const realFetch = window.fetch;
window.fetch = (src) => (src === "/apples.csv" ? Promise.resolve(new Response("\\uFEFFYear,Apples\\n2024,5\\n2025,7", { headers: { "content-type": "text/plain" } })) : realFetch(src));
const instance = await init({ threshold: 0, transforms: { perMonth, broken, columns } });
const byId = (id) => document.getElementById(id);
byId("semicolons").scrollIntoView();
for (let tries = 0; tries < 50 && !byId("semicolons").classList.contains("is-built"); tries++) await new Promise((ok) => setTimeout(ok, 100));
const message = (id) => byId(id).querySelector(".tablechart-load-error");
const built = (id) => !!byId(id).tablechart;
const bodyRows = (id) => byId(id).querySelectorAll("tbody tr").length;
const failed = ["unknown", "missing", "wrong", "uneven", "nocsv", "unevencsv"];
const cells = (id) => [...byId(id).querySelectorAll("table tr")].map((tr) => [...tr.children].map((cell) => cell.textContent).join("|")).join("/");
window.done = {
	charts: instance.charts.length,
	plain: built("plain") && bodyRows("plain") === 2,
	transformed: built("transformed") && bodyRows("transformed") === 3,
	tables: Object.fromEntries(["quoted", "semicolons", "tabs", "byname"].map((id) => [id, built(id) && cells(id)])),
	shown: [...byId("semicolons").querySelectorAll(".tablechart-value")].map((value) => value.textContent).filter(Boolean).join(" "),
	headKept: byId("transformed").querySelector("thead th:last-child")?.textContent === "Rain",
	messages: failed.filter((id) => message(id) && !built(id)),
	status: message("missing")?.getAttribute("role"),
	key: message("missing")?.getAttribute("data-i18n"),
	text: message("missing")?.textContent,
	headStays: byId("uneven").querySelector("thead") !== null && bodyRows("uneven") === 0,
};
`;

const result = await run(page(body, script), { port: 4616, cdpPort: 9616 });

const failures = [];
const check = checkerOf(failures);
check(result.plain, "A JSON file with a list of rows did not make a chart.");
check(result.transformed, "A transform did not turn other JSON into the rows of a chart.");
check(result.headKept, "The header row written in the figure was not kept with a transform.");
check(result.messages.length === 6, `Only ${result.messages.join(", ") || "none"} of the six figures that cannot load have a message instead of a chart.`);
check(result.charts === 6, `${result.charts} charts were made, where 6 have complete data.`);
const tables = {
	quoted: ['Grower|Apples|Pears, ripe/Smith, J.|1.50|NA/The "old" farm|1.2e-2|.5', "quotes, comments or an empty line"],
	semicolons: ["Jaar|Regen/2024|1,5/2025|2,25", "semicolons"],
	tabs: ["year|temp/2024|11/2025|12", "tabs and a transform"],
	byname: ["Year|Apples/2024|5/2025|7", "plain text as its type"],
};
for (const [id, [table, what]] of Object.entries(tables)) check(result.tables[id] === table, `A CSV file with ${what} gave the table ${result.tables[id]}.`);
check(result.shown === "1.50 2.25", `Numbers with a decimal comma are shown as ${result.shown}.`);
check(result.status === "status", 'The message has no role="status".');
check(result.key === "tablechart-load-error", "The message has no translation key.");
check(result.text === "The data for this chart could not be loaded.", `The message says "${result.text}".`);
check(result.headStays, "The table written in the figure did not stay as it was when its data failed the checks.");

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("JSON and CSV make a chart, a transform turns other data into rows, and data that cannot load gives a message instead of a chart.");
