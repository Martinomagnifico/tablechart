import { tableOf } from "../shared/table";

const escapeCsv = (value: string): string => {
	const clean = value.replace(/\s+/g, " ").trim();
	return /[",\r\n]/.test(clean) ? `"${clean.replace(/"/g, '""')}"` : clean;
};

/** Derives a lowercase filename slug from a figure's `<figcaption>`, or `"chart"` if absent. */
export const slugOf = (figure: HTMLElement): string => {
	const caption = figure.querySelector(":scope > figcaption");
	const slug = (caption?.textContent ?? "")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return slug || "chart";
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** Serializes the figure's `<table>` (including data transformed from Markdown or JSON) into RFC-4180 CSV. */
export const tableToCsv = (figure: HTMLElement): string => {
	const table = tableOf(figure);
	if (!table) return "";

	const rows = Array.from(table.querySelectorAll("tr"));
	const lines = rows
		.map((row) => Array.from(row.children).filter((cell) => cell.tagName === "TH" || cell.tagName === "TD"))
		.filter((cells) => cells.length > 0)
		.map((cells) => cells.map((cell) => escapeCsv(cell.textContent ?? "")).join(","));

	return lines.join("\r\n");
};

/** Triggers a browser `.csv` file download of the figure's data table. */
export const downloadCsv = (figure: HTMLElement, filename?: string): void => {
	const csv = tableToCsv(figure);
	if (!csv) return;

	// UTF-8 BOM keeps currency symbols and accented characters intact when opened in Excel.
	const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
	const url = URL.createObjectURL(blob);

	const link = document.createElement("a");
	link.href = url;
	link.download = filename ?? `${slugOf(figure)}.csv`;
	document.body.append(link);
	link.click();
	link.remove();

	setTimeout(() => URL.revokeObjectURL(url), 0);
};
