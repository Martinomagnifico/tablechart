// The label of an annotation as markup: the author's own elements as written, or else its text with its translation key, as published.

const tidy = (text: string): string => text.trim().replace(/\s+/g, " ");

/** Text that shows as written in markup, such as a number with `<` in it. */
export const escaped = (text: string): string => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The label of `spec` without the elements that match `leaveOut`, such as its caption; empty without text. */
export const labelMarkup = (spec: HTMLElement, leaveOut?: string): string => {
	const copy = spec.cloneNode(true) as HTMLElement;
	if (leaveOut) for (const element of copy.querySelectorAll(leaveOut)) element.remove();
	if (!tidy(copy.textContent ?? "")) return "";
	if (copy.childElementCount) return tidy(copy.innerHTML);

	const text = escaped(tidy(copy.textContent ?? ""));
	const key = spec.getAttribute("data-i18n");
	return key ? `<span data-i18n="${escaped(key)}">${text}</span>` : text;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };

/** The text of markup as it shows, without its elements. */
export const plainOf = (markup: string): string => markup.replace(/<[^>]*>/g, "").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_all, name: string) => ENTITIES[name]);
