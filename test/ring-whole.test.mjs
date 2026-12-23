// A donut or pie with a set scale: the slices are a share of its end, a track is under the whole ring, and a part of a circle is lower.
//
//   node test/ring-whole.test.mjs          test the current build (run npm run build first)
import { page, run } from "./browser.mjs";
import { checkerOf, fail, pass } from "./report.mjs";

const one = `<table><tbody><tr><th>Done</th><td>72%</td></tr></tbody></table>`;
const two = `<table><tbody><tr><th>A</th><td>34%</td></tr><tr><th>B</th><td>21%</td></tr></tbody></table>`;

const body = `
<style>
	figure { width: 400px; }
	.half { --tablechart-circle-angle: 180deg; }
	.own { --tablechart-track-color: rgb(255, 0, 0); }
	.round-end { --tablechart-slice-radius-end: 100px; }
</style>
<figure id="plain" data-chart="donut">${one}</figure>
<figure id="whole" data-chart="donut" data-chart-scale="0 100">${one}</figure>
<figure id="half" class="half own" data-chart="donut" data-chart-scale="0 100">${one}</figure>
<figure id="roundEnd" class="round-end" data-chart="donut" data-chart-scale="0 100">${one}</figure>
<figure id="pie" data-chart="pie" data-chart-scale="0 100">${two}</figure>`;

const script = `
import { init } from "/tablechart.mjs";
await init({ threshold: 0, animate: false });
await new Promise((ok) => setTimeout(ok, 800));
// The box round the slices and the track together: the whole ring.
const ringBox = (figure) => {
	const boxes = [...figure.querySelectorAll(".tablechart-slice, .tablechart-track")].map((element) => element.getBBox());
	const [left, top] = [Math.min(...boxes.map((one) => one.x)), Math.min(...boxes.map((one) => one.y))];
	return { width: Math.max(...boxes.map((one) => one.x + one.width)) - left, height: Math.max(...boxes.map((one) => one.y + one.height)) - top };
};
const of = (id) => {
	const figure = document.getElementById(id);
	const slice = figure.querySelector(".tablechart-slice");
	const track = figure.querySelector(".tablechart-track");
	const box = (element) => element?.getBBox();
	return {
		track: !!track,
		trackFill: track ? getComputedStyle(track).fill : "",
		slice: box(slice) && { width: box(slice).width, height: box(slice).height },
		ring: ringBox(figure),
		shownNumbers: [...figure.querySelectorAll(".tablechart-value:not(.tablechart-probe)")].filter((text) => Number(getComputedStyle(text).opacity) > 0).length,
		centre: figure.querySelector(".tablechart-centre:not(.tablechart-probe)")?.textContent ?? "",
		arcs: (slice?.getAttribute("d").match(/A/g) ?? []).length,
		trackArcs: (track?.getAttribute("d").match(/A/g) ?? []).length,
		totalRow: !!figure.querySelector("tfoot [data-chart-total]"),
		height: figure.querySelector("svg").getBoundingClientRect().height,
	};
};
window.done = Object.fromEntries(["plain", "whole", "half", "roundEnd", "pie"].map((id) => [id, of(id)]));
`;

const result = await run(page(body, script), { port: 4653, cdpPort: 9653 });

const failures = [];
const check = checkerOf(failures);
const { plain, whole, half, roundEnd, pie } = result;

check(!plain.track, "A donut without a scale has a track.");
check(whole.track, "A donut with data-chart-scale has no track.");
check(pie.slice && pie.slice.width < pie.ring.width * 0.6, `A slice of 34% is as wide as the whole pie: ${JSON.stringify(pie)}.`);
check(whole.centre === "72%", `The middle shows "${whole.centre}", not 72%.`);
check(whole.shownNumbers === 0, `One value with a track still has ${whole.shownNumbers} slice numbers.`);
check(!whole.totalRow, "One value gets a hidden total row.");
check(half.trackFill === "rgb(255, 0, 0)", `--tablechart-track-color gives ${half.trackFill}.`);
check(half.ring.height < half.ring.width * 0.6, `A half ring is not about half as high as wide: ${JSON.stringify(half.ring)}.`);
check(half.height < whole.height * 0.75, `A half ring is ${half.height}px high, next to ${whole.height}px for a whole one.`);
check(roundEnd.arcs === whole.arcs + 2, `A round end gives ${roundEnd.arcs} arcs in the slice, next to ${whole.arcs} without.`);
check(roundEnd.trackArcs === whole.trackArcs + 2, `The track after a round end has ${roundEnd.trackArcs} arcs, next to ${whole.trackArcs} without, so it does not curve round it.`);
check(pie.track, "A pie with data-chart-scale has no track.");

if (failures.length) {
	for (const failure of failures) fail(`${failure}`);
	process.exit(1);
}
pass("With a set scale, a donut or pie fills its share and shows a track; a half ring is lower.");
