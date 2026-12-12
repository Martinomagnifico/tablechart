// Writes the Markdown files for AI tools, from the templates in docs/src/ai, with the types, the kit and the CSS variables
// taken from the source, so they stay right.
//
//   node scripts/ai-files.mjs
//
// In a template: {{version}}, {{site}}, {{types file Name Name …}}, {{kit}}, {{variables}}, {{pages}} and {{reference page}}.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TEMPLATES = join(ROOT, 'docs/src/ai');
const OUT = join(ROOT, 'docs/public');
const SITE = 'https://martinomagnifico.github.io/tablechart/';
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const REPO = 'https://github.com/martinomagnifico/tablechart';
const KOFI = 'https://ko-fi.com/martinomagnifico';

// At the end of every file.
const ABOUT = `## About Tablechart

Tablechart is free and open source, with the MIT license. The code, the issues and the releases are on GitHub: ${REPO}

If someone wants to support Tablechart, there is a Ko-fi page: ${KOFI}. A star on GitHub is also welcome.
`;

// ---------------------------------------------------------------------------------------------------------------------

/** The comment right above line `at`, if there is one. */
const commentAbove = (lines, at) => {
	let start = at;
	while (start > 0 && /^\s*(\/\*\*|\*|\/\/)/.test(lines[start - 1])) start -= 1;
	return lines.slice(start, at);
};

/** The end of a declaration that starts at line `at`: the line that closes its braces and ends with `;` or `}`. */
const endOf = (lines, at) => {
	let depth = 0;
	for (let index = at; index < lines.length; index += 1) {
		for (const character of lines[index]) {
			if ('{(['.includes(character)) depth += 1;
			if ('})]'.includes(character)) depth -= 1;
		}
		if (depth <= 0 && /[;}]\s*$/.test(lines[index])) return index;
	}
	return lines.length - 1;
};

/** The declaration of `name` in `file`, with its comment, as written. */
const declarationOf = (file, name) => {
	const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
	const at = lines.findIndex((line) => new RegExp(`^(export )?(interface|type) ${name}\\b`).test(line));
	if (at < 0) throw new Error(`No type ${name} in ${file}`);
	return [...commentAbove(lines, at), ...lines.slice(at, endOf(lines, at) + 1)].join('\n');
};

const typesBlock = (file, names) => ['```ts', `// ${file}`, ...names.map((name) => declarationOf(file, name)).join('\n\n').split('\n'), '```'].join('\n');

// ---------------------------------------------------------------------------------------------------------------------

/** Each helper of `Tablechart.kit`, with the comment above it in its file. */
const kitList = () => {
	const kit = readFileSync(join(ROOT, 'src/chart/kit.ts'), 'utf8');
	const rows = [];

	for (const [, names, from] of kit.matchAll(/export \{([^}]+)\} from "\.\/([^"]+)";/g)) {
		const file = `src/chart/${from}.ts`;
		const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');

		for (const raw of names.split(',')) {
			const name = raw.replace(/^\s*type\s+/, '').trim();
			const at = lines.findIndex((line) => new RegExp(`^export (const|function|type|interface) ${name}\\b`).test(line));
			const comment = at < 0 ? '' : commentAbove(lines, at).join(' ').replace(/\/\*\*|\*\/|^\s*\*|\s\*\s|\/\//g, ' ').replace(/\s+/g, ' ').trim();
			rows.push(`| \`${name}\` | \`${file}\` | ${comment.replace(/\|/g, '\\|')} |`);
		}
	}

	return ['| Helper | File | Is |', '| --- | --- | --- |', ...rows].join('\n');
};

// ---------------------------------------------------------------------------------------------------------------------

/** HTML of the variables page as Markdown: code in backticks, links as their text. */
const plain = (html) =>
	html
		.replace(/<code>(.*?)<\/code>/g, '`$1`')
		.replace(/<a [^>]*>(.*?)<\/a>/g, '$1')
		.replace(/<[^>]+>/g, '')
		.replace(/\|/g, '\\|');

/** Every CSS variable, by the sections of the variables page. */
const variableList = () => {
	const page = readFileSync(join(ROOT, 'docs/src/views/reference/variables.pug'), 'utf8');
	const parts = [];

	for (const [, title, rows] of page.matchAll(/\+section\("([^"]+)"\)[\s\S]*?\+vars\((\[[\s\S]*?\n\t\t\])\)/g)) {
		const list = new Function(`return ${rows}`)();
		parts.push(`### ${title}\n\n| Variable | Default | Sets |\n| --- | --- | --- |\n${list.map(([name, value, sets]) => `| \`${name}\` | ${plain(value)} | ${plain(sets)} |`).join('\n')}`);
	}

	return parts.join('\n\n');
};

// ---------------------------------------------------------------------------------------------------------------------

/** The end of a `#[…]` that starts at `at`, past the brackets inside it. */
const closingOf = (text, at) => {
	let depth = 0;
	for (let index = at; index < text.length; index += 1) {
		if (text[index] === '[') depth += 1;
		if (text[index] === ']' && --depth === 0) return index;
	}
	return text.length - 1;
};

/** Pug text as Markdown: `#[code …]` in backticks, `#[a(href=url('…')) …]` as a link, other tags as their text. */
const markdownOf = (text) => {
	let out = '';
	let index = 0;

	while (index < text.length) {
		const start = text.indexOf('#[', index);
		if (start < 0) return (out + text.slice(index)).replace(/\|/g, '\\|');
		const end = closingOf(text, start + 1);
		const inner = text.slice(start + 2, end);
		const link = inner.match(/^a\(href=(?:url\('([^']+)'\)|"([^"]+)"|'([^']+)')[^)]*\)\s*(.*)$/s);
		const tag = inner.match(/^(\w+)\s+(.*)$/s);
		out += text.slice(index, start);
		if (link) out += `[${markdownOf(link[4])}](${link[1] ? SITE + link[1].replace(/^\//, '') : (link[2] ?? link[3])})`;
		else if (inner.trim() === '+v2') out = out.trimEnd();
		else if (tag?.[1] === 'code') out += `\`${tag[2]}\``;
		else if (tag?.[1] === 'b' || tag?.[1] === 'strong') out += `**${markdownOf(tag[2])}**`;
		else out += markdownOf(tag?.[2] ?? inner);
		index = end + 1;
	}

	return out.replace(/\|/g, '\\|');
};

/** A cell of a Pug table as Markdown. */
const cellOf = (line) => {
	const text = line.replace(/^\s*t[dh]/, '');
	if (text.startsWith(': code ')) return `\`${text.slice(7)}\``;
	if (text.startsWith(':')) return markdownOf(text.replace(/^:\s*\w+\s*/, ''));
	return markdownOf(text.trim());
};

/** The tables of a reference page as Markdown, under the headings of its sections. */
const referenceOf = (page) => {
	const lines = readFileSync(join(ROOT, 'docs/src/views', page), 'utf8').split('\n');
	const parts = [];
	let rows = null;
	let row = null;

	const close = () => {
		if (!rows?.length) return;
		const [head, ...body] = rows;
		parts.push([`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...body.map((cells) => `| ${cells.join(' | ')} |`)].join('\n'));
		rows = null;
	};

	for (const line of lines) {
		const section = line.match(/^\t\+section\("([^"]+)"\)/);
		if (section) {
			close();
			if (section[1] !== 'Next') parts.push(`### ${section[1]}`);
			continue;
		}
		if (/^\t+table\s*$/.test(line)) {
			close();
			rows = [];
			continue;
		}
		if (rows && /^\t+tr\s*$/.test(line)) {
			row = [];
			rows.push(row);
			continue;
		}
		if (rows && row && /^\t+t[dh][\s:]/.test(line)) row.push(cellOf(line));
		else if (rows && line.trim() && !/^\t+(thead|tbody)\s*$/.test(line)) close();
		else if (!rows && /^\t\tp /.test(line)) parts.push(markdownOf(line.replace(/^\t\tp /, '')));
	}

	close();
	return parts.join('\n\n');
};

// ---------------------------------------------------------------------------------------------------------------------

const VIEWS = join(ROOT, 'docs/src/views');
const SECTIONS = ['', 'types', 'features', 'styling', 'accessibility', 'reference'];
const START = ['intro.pug', 'get-started.pug', 'how-it-works.pug', 'data.pug', 'data-from-a-file.pug'];

/** Each page of the docs with its description, by section, as links. */
const pageList = () =>
	SECTIONS.map((section) => {
		const files = section ? readdirSync(join(VIEWS, section)).filter((name) => name.endsWith('.pug')) : START;
		const lines = files.map((name) => {
			const page = readFileSync(join(VIEWS, section, name), 'utf8');
			const title = page.match(/pagetitle = "([^"]+)"/)?.[1].split(' | ').pop() ?? name;
			const description = page.match(/pagedescription = "([^"]+)"/)?.[1] ?? '';
			const path = [section, name.replace('.pug', '.html')].filter(Boolean).join('/');
			return `- [${title}](${SITE}${path}): ${description}`;
		});
		return `## ${section ? section[0].toUpperCase() + section.slice(1) : 'Start'}\n\n${lines.join('\n')}`;
	}).join('\n\n');

// ---------------------------------------------------------------------------------------------------------------------

const fill = (template) =>
	template
		.replaceAll('{{version}}', version)
		.replaceAll('{{site}}', SITE)
		.replace(/\{\{types ([^ ]+) ([^}]+)\}\}/g, (_all, file, names) => typesBlock(file, names.trim().split(/\s+/)))
		.replace('{{kit}}', kitList)
		.replace('{{variables}}', variableList)
		.replace('{{pages}}', pageList)
		.replace(/\{\{reference ([^}]+)\}\}/g, (_all, page) => referenceOf(page.trim()));

mkdirSync(join(OUT, 'ai'), { recursive: true });

for (const name of readdirSync(TEMPLATES)) {
	const text = `${fill(readFileSync(join(TEMPLATES, name), 'utf8')).trimEnd()}\n\n${ABOUT}`;
	writeFileSync(join(OUT, name === 'llms.txt' ? name : join('ai', name)), text);
}

console.log(`✓ The files for AI tools are in docs/public: llms.txt and ai/.`);
