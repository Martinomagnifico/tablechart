// The HTML of a pandas or polars DataFrame, inside the elements of a notebook or Quarto, makes a chart with its names and values.
//
//   npm run test:dataframe                   test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const row = (tag, cells) => `<tr>${cells.map((cell) => `<${tag}>${cell}</${tag}>`).join("")}</tr>`;
const indexed = ([index, ...cells]) => `<tr><th>${index}</th>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`;

// As `_repr_html_()` of pandas writes it, with its styles and size.
const pandas = (heads, rows) => `<div><style scoped>.dataframe thead th { text-align: right; }</style><table border="1" class="dataframe"><thead>${heads.map((head) => row("th", head)).join("")}</thead><tbody>${rows.map(indexed).join("")}</tbody></table><p>${rows.length} rows × 2 columns</p></div>`;
const polars = `<div><style>.dataframe { color: red; }</style><small>shape: (2, 2)</small><table border="1" class="dataframe"><thead>${row("th", ["country", "gdp"])}${row("td", ["str", "f64"])}</thead><tbody>${row("td", ["&quot;NL&quot;", "1.5"])}${row("td", ["&quot;BE&quot;", "null"])}</tbody></table></div>`;

const figure = (id, content, type = "column") => `<figure id="${id}" data-chart="${type}"><figcaption>${id}</figcaption><div class="cell">${content}</div></figure>`;
const body = [
	figure("counted", pandas([["", "year", "North"]], [[0, 2023, 11.8], [1, 2024, 11.2]])),
	figure("sorted", pandas([["", "country", "gdp"]], [[1, "BE", "NaN"], [0, "NL", "1.500000e+00"], [2, "DE", "3.000000e-01"]])),
	figure("named", pandas([["station", "North", "South"], ["year", "", ""]], [[2023, 11.8, 12.9], [2024, 11.2, 12.4]])),
	figure("years", pandas([["", "a", "b"]], [[2023, 1, 3], [2024, 2, 4]])),
	figure("single", pandas([["", "a"]], [[0, 5], [1, 6]])),
	figure("cut", pandas([["", "name", "value"]], [[0, "a", 1], ["...", "...", "..."], [99, "z", 2]])),
	figure("polars", polars),
	figure("code", `<pre>df.head()</pre>${pandas([["", "year", "North"]], [[0, 2023, 11.8], [1, 2024, 11.2]])}`),
	// Not a DataFrame: the names 0 and 1 can be real.
	figure("plain", `<table><thead>${row("th", ["", "Home", "Away"])}</thead><tbody>${indexed([0, 3, 4])}${indexed([1, 5, 6])}</tbody></table>`),
].join("");

const script = `
import { init } from "/tablechart.mjs";
const warnings = [];
console.warn = (message, element) => warnings.push([String(message), element?.id]);
await init({ threshold: 0, animate: false });
const figures = [...document.querySelectorAll("figure")];
const cells = (figure) => [...figure.querySelectorAll("table tr")].map((tr) => [...tr.children].map((cell) => cell.textContent).join("|")).join("/");
const shown = (id) => [...document.querySelectorAll("#" + id + " .tablechart-value:not(.tablechart-probe)")].map((value) => value.textContent).join(" ");
const until = async (test) => { for (let tries = 0; tries < 50 && !test(); tries++) await new Promise((ok) => setTimeout(ok, 100)); };
await until(() => shown("sorted"));
window.done = {
	tables: Object.fromEntries(figures.map((figure) => [figure.id, figure.tablechart ? cells(figure) : "no chart"])),
	left: figures.filter((figure) => figure.querySelector(":scope > .cell")).map((figure) => figure.id),
	code: document.querySelector("#code > .cell")?.textContent,
	values: shown("sorted"),
	cut: warnings.filter(([message]) => message.includes("DataFrame")).map(([, id]) => id),
};
`;

const result = await run(page(body, script), { port: 4641, cdpPort: 9641 });

const failures = [];
const check = checkerOf(failures);
const tables = {
	counted: ["year|North/2023|11.8/2024|11.2", "an index that counts the rows"],
	sorted: ["country|gdp/BE|NaN/NL|1.500000e+00/DE|3.000000e-01", "an index that counts the rows, in another order"],
	named: ["year|North|South/2023|11.8|12.9/2024|11.2|12.4", "a named index"],
	years: ["|a|b/2023|1|3/2024|2|4", "years as an index without a name"],
	single: ["|a/0|5/1|6", "one column"],
	polars: ["country|gdp/NL|1.5/BE|null", "the types and quotes of polars"],
	code: ["year|North/2023|11.8/2024|11.2", "code above it"],
	plain: ["|Home|Away/0|3|4/1|5|6", "no DataFrame, but a table in another element,"],
};
for (const [id, [table, what]] of Object.entries(tables)) check(result.tables[id] === table, `A figure with ${what} gave the table ${result.tables[id]}.`);
check(JSON.stringify(result.left) === '["code"]' && result.code === "df.head()", `The elements around these tables stayed: ${result.left.join(", ")}, with "${result.code}".`);
check(result.values === "1.5 0.3", `Numbers such as 1.500000e+00 are shown as ${result.values}.`);
check(JSON.stringify(result.cut) === '["cut"]', `The warning about a DataFrame without all its rows came for: ${result.cut.join(", ") || "none"}.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("A DataFrame of pandas or polars makes a chart with its names and values.");
