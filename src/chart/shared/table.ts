/** The table of a chart: the first one that is not in its summary, as a summary can have a table of its own. */
export const tableOf = (figure: Element): HTMLTableElement | null => {
	for (let child = figure.firstElementChild; child; child = child.nextElementSibling) {
		if (child.tagName === "TABLE") return child as HTMLTableElement;
	}
	return Array.from(figure.querySelectorAll("table")).find((table) => !table.closest(".chart-summary")) ?? null;
};

/** How many rows the bodies of a table have together. */
export const bodyRowCount = (table: HTMLTableElement | null): number => {
	let count = 0;
	for (const body of Array.from(table?.tBodies ?? [])) count += body.rows.length;
	return count;
};

/** How many `td` cells a row has, without the `th`. */
export const tdCount = (row: Element | undefined): number => {
	let count = 0;
	for (let child = row?.firstElementChild; child; child = child.nextElementSibling) {
		if (child.tagName === "TD") count++;
	}
	return count;
};
