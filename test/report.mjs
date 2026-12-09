// The result lines of the tests: a pass in green with its number of checks, and a failure in red, if the terminal shows colour.
import { styleText } from "node:util";

let checks = 0;

/** A check that adds `text` to `failures` if it does not hold, and counts for the next pass(). */
export const checkerOf = (failures) => (ok, text) => {
	checks++;
	return ok || failures.push(text);
};

/** Checks that a test counts itself, such as its rules. */
export const counted = (count) => {
	checks += count;
};

/** The line of a test that passed; the reporter adds up the checks in brackets. */
export const pass = (text) => {
	const count = checks ? styleText("gray", ` (${checks} ${checks === 1 ? "check" : "checks"})`) : "";
	checks = 0;
	console.log(`${styleText("green", `✓ ${text}`)}${count}`);
};

export const fail = (text) => console.error(styleText("red", `✗ ${text}`, { stream: process.stderr }));

/** Other lines of a test in the colour of a pass, such as the table of the speed test. */
export const green = (text) => styleText("green", text);
