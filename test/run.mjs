// Runs the tests with `node:test`, one file at a time and the speed test last, with the reporter of reporter.mjs.
//
//   node test/run.mjs
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { run } from "node:test";
import { fileURLToPath } from "node:url";
import reporter from "./reporter.mjs";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const LAST = "speed.test.mjs";

const names = readdirSync(DIR)
	.filter((name) => name.endsWith(".test.mjs"))
	.sort((first, second) => Number(first === LAST) - Number(second === LAST) || first.localeCompare(second));

// Colour in the tests follows the terminal of this script, as their output goes through a pipe.
if (process.stdout.hasColors?.() && !process.env.NO_COLOR) process.env.FORCE_COLOR ??= "1";

const stream = run({ files: names.map((name) => join(DIR, name)), concurrency: 1 });
stream.on("test:fail", () => {
	process.exitCode = 1;
});
stream.compose(reporter).pipe(process.stdout);
