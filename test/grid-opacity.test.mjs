// The opacity of the gridlines: one default on a light background, a higher one on a dark background, and the variables that set them.
//
//   node test/grid-opacity.test.mjs          test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const table = `<table><thead><tr><th>Year</th><th>North</th></tr></thead><tbody>
	<tr><th>2023</th><td>41</td></tr><tr><th>2024</th><td>58</td></tr><tr><th>2025</th><td>77</td></tr></tbody></table>`;

const charts = {
	light: "",
	dark: "dark",
	ownLight: "own-light",
	ownDark: "dark own-dark",
	both: "dark both",
};

const body = `
<style>
	.dark { background: #16161c; color: #f2f2f5; }
	.own-light { --tablechart-grid-opacity-on-light: 0.05; }
	.own-dark { --tablechart-grid-opacity-on-dark: 0.3; }
	.both { --tablechart-grid-opacity: 0.12; --tablechart-grid-opacity-on-dark: 0.3; }
</style>
${Object.entries(charts).map(([id, name]) => `<figure id="${id}" class="${name}" data-chart="line" data-chart-grid>${table}</figure>`).join("\n")}`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0 });
await new Promise((ok) => setTimeout(ok, 600));
const opacityOf = (id) => Number(getComputedStyle(document.querySelector("#" + id + " .tablechart-grid")).strokeOpacity);
window.done = Object.fromEntries(${JSON.stringify(Object.keys(charts))}.map((id) => [id, opacityOf(id)]));
`;

const result = await run(page(body, script), { port: 4652, cdpPort: 9652 });

const failures = [];
const check = checkerOf(failures);

check(Math.abs(result.light - 0.12) < 0.001, `On a light background, the grid opacity is ${result.light}, not 0.12.`);
check(Math.abs(result.dark - 0.2) < 0.001, `On a dark background, the grid opacity is ${result.dark}, not 0.2.`);
check(Math.abs(result.ownLight - 0.05) < 0.001, `--tablechart-grid-opacity-on-light gives ${result.ownLight}, not 0.05.`);
check(Math.abs(result.ownDark - 0.3) < 0.001, `--tablechart-grid-opacity-on-dark gives ${result.ownDark}, not 0.3.`);
check(Math.abs(result.both - 0.12) < 0.001, `--tablechart-grid-opacity does not win over -on-dark: ${result.both}.`);

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("Gridlines get 0.12 on a light background and 0.2 on a dark one, and the variables set them.");
