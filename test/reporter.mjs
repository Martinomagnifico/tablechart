// The reporter for the tests: their own lines, a failed file in red, and one line with the totals, checks included.
import { relative } from "node:path";
import { styleText, stripVTControlCharacters } from "node:util";

const CHECKS = /\((\d+) checks?\)/;

export default async function* reporter(source) {
	const files = { passed: 0, failed: 0 };
	let checks = 0;
	const started = performance.now();

	for await (const { type, data } of source) {
		if (type === "test:stdout" || type === "test:stderr") {
			checks += Number(CHECKS.exec(stripVTControlCharacters(data.message))?.[1] ?? 0);
			yield data.message;
		} else if (type === "test:pass" && data.nesting === 0) files.passed++;
		else if (type === "test:fail" && data.nesting === 0) {
			files.failed++;
			yield `${styleText("red", `✖ ${relative(process.cwd(), data.name)} failed`)}\n`;
		}
	}

	const seconds = ((performance.now() - started) / 1000).toFixed(1);
	const all = files.passed + files.failed;
	const line = files.failed ? `${files.failed} of ${all} test files failed, in ${seconds} s` : `${all} test files with ${checks} checks passed, in ${seconds} s`;
	yield `\n${styleText(files.failed ? "red" : "green", line)}\n`;
}
