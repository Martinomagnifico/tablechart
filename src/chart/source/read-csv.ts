// The rows of a CSV or TSV file as lists of text, with the names of the columns in the first list.

const SEPARATORS = ["\t", ";", ","];

// Datasets often start with lines of comments.
const COMMENTS = /^(?:(?:#.*|[ \t]*)(?:\r\n|\n|\r))+/;

/** Whether a response is CSV: by its address, as GitHub sends a raw file as plain text, or by its type. */
export const isCsv = (src: string, type: string): boolean =>
	/\.[ct]sv$/i.test(new URL(src, window.location.href).pathname) || /\/(csv|tab-separated-values)\b/i.test(type);

/** The separator that is most often in the first line, outside its quotes. */
const separatorOf = (text: string): string => {
	const [line] = text.replace(/"[^"]*"/g, "").split(/[\r\n]/, 1);
	const count = (separator: string) => line.split(separator).length;
	return SEPARATORS.reduce((best, one) => (count(one) > count(best) ? one : best));
};

const textOf = (field: string): string => {
	const text = field.trim();
	return /^".*"$/s.test(text) ? text.slice(1, -1).replace(/""/g, '"') : text;
};

export const readCsv = (file: string): string[][] => {
	const text = file.replace(COMMENTS, "");
	const separator = separatorOf(text);
	const field = new RegExp(`( *"[^"]*(?:""[^"]*)*" *|[^${separator}\\r\\n]*)(${separator}|\\r\\n|\\n|\\r|$)`, "y");
	const rows: string[][] = [];
	let row: string[] = [];

	while (field.lastIndex < text.length) {
		const [, value, end] = field.exec(text) as RegExpExecArray;
		row.push(textOf(value));
		if (end === separator && field.lastIndex < text.length) continue;

		// A separator at the end of the file has an empty field after it.
		if (end === separator) row.push("");
		if (row.some(Boolean)) rows.push(row);
		row = [];
	}

	return rows;
};
