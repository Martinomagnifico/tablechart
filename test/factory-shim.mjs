// With `TABLECHART_FACTORY=1`, the tests get the factory in place of the published library: the same imports, with `data-chart`.
const load = (src) => `if (!document.querySelector('script[src="${src}"]')) await new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: "${src}", onload: ok, onerror: no })));`;

const main = `${load("/tablechart-factory.js")}
const factory = window.TablechartFactory;

// A figure with \`data-chart\` is a chart of the factory of that type; a header with it is a series, so it stays.
const mark = (elements) => {
	for (const element of elements) if (element.tagName !== "TH" && !element.hasAttribute("data-factory")) element.setAttribute("data-factory", element.getAttribute("data-chart") || "column");
};

export const init = (options = {}, root = document) => {
	const selector = options.selector ?? "[data-chart]";
	mark([...(root instanceof Element && root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)]);
	return factory.initFactory({ ...options, selector: "[data-factory]" }, root);
};

export const create = (element, options = {}) => {
	mark([element]);
	return factory.createFactory(element, options);
};

export const { addType, usePatterns, defaultConfig, kit } = factory;
`;

const additional = `import "/tablechart.mjs";
${load("/tablechart-factory-additional-types.js")}
export const scatter = window.TablechartFactory.typeOf("scatter");
export const candlestick = window.TablechartFactory.typeOf("candlestick");
export const diverging = window.TablechartFactory.typeOf("diverging");
`;

/** The module or file served in place of `path`, or null for the file itself. */
export const factoryFile = (path) => {
	if (!process.env.TABLECHART_FACTORY) return null;
	if (path === "/tablechart.mjs") return { text: main };
	if (path === "/tablechart-additional-types.mjs") return { text: additional };
	if (path === "/tablechart.css") return { file: "/tablechart-factory.css" };
	return null;
};
