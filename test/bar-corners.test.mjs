// Rounded columns and bars with a border: the border is cut off at the outline of the bar, round corners included, so it is as
// thick in the corners as along the sides.
//
//   npm run test:bar-corners                  test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { counted, fail, pass } from "./report.mjs";

// A light bar on white gets a border for its contrast.
const look = "width: 455px; --tablechart-corner-radius: 6px; --tablechart-bar-color: #e8e2d8";
const table = `<table><tbody><tr><th>Up</th><td>58</td></tr><tr><th>Down</th><td>-24</td></tr></tbody></table>`;

const body = ["column", "bar"].map((type) => `<figure data-chart="${type}" style="${look}">${table}</figure>`).join("");

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0, animate: false });
const frames = (n) => new Promise((ok) => { const step = () => (n-- ? requestAnimationFrame(step) : ok()); step(); });
await frames(10);

window.done = [...document.querySelectorAll("figure")].flatMap((figure) =>
	[...figure.querySelectorAll("path.tablechart-bar")].map((bar, index) => ({
		of: figure.dataset.chart + " " + (index ? "below zero" : "above zero"),
		stroke: getComputedStyle(bar).stroke,
		clip: getComputedStyle(bar).clipPath,
	}))
);
`;

const result = await run(page(body, script), { port: 4628, cdpPort: 9628 });

// The corners of the end of each bar, in the order of inset(): top left, top right, bottom right, bottom left.
const EXPECTED = {
	"column above zero": "6px 6px 0px 0px",
	"column below zero": "0px 0px 6px 6px",
	"bar above zero": "0px 6px 6px 0px",
	"bar below zero": "6px 0px 0px 6px",
};

const failures = [];
if (result.length !== 4) failures.push(`Expected 4 rounded bars, found ${result.length}.`);
for (const { of, stroke, clip } of result) {
	if (stroke === "none") failures.push(`${of}: the bar has no border, so this tests nothing.`);
	const corners = clip.match(/round ([^)]*?)\)?\s*fill-box/)?.[1]?.trim();
	if (corners !== EXPECTED[of]) failures.push(`${of}: the border is cut off at "${clip}", not at corners ${EXPECTED[of]}.`);
}

counted(result.length * 2);
if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("The border of a rounded column or bar is cut off at its round corners, on the end that shows its value.");
