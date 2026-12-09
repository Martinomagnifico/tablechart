# Tablechart: notes for coding agents

Tablechart turns an HTML table into a chart. The table stays the source of the data, and the chart is a view of it.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Builds the library, then runs every test in `test/`. |
| `npm run docs` | Writes the AI files and starts the docs on http://localhost:5173/ (paths without `/tablechart/`). |
| `npm run docs:build` | Checks the CSS variables page, writes the AI files and builds the docs. |
| `npm run size` | Reports the gzipped size of each entry and saves it in `docs/src/data/size.json`. |

A change is done when `npm test` and `npm run docs:build` pass.

## Layout

- `src/chart/`: the library. A chart is a scene of marks (`scene.ts`). `engine/` moves between scenes, `render/` turns a scene into SVG and HTML, `charts/` makes the scene of each type, and `steps/` handles `data-fragment`.
- `src/chart/tablechart.css`: the one stylesheet.
- `src/patterns/` and `src/summary/`: separate imports.
- `test/`: Node tests in a headless browser (`*.test.mjs`).
- `docs/src/views/`: the docs pages, in Pug. The mixins are in `templates/includes/_mixins.pug`.
- `docs/src/ai/`: templates for `llms.txt` and the Markdown files for AI tools. `scripts/ai-files.mjs` writes them to `docs/public/`, so only the templates get edits.

## Code

- Small files in folders, and short functions. A long file gets split.
- Readable names, no single letters. A blank line between functions, and a dash line between sections.
- A comment is at most one line, and only for a reason that the code does not show.
- Size matters: `npm run size` before and after a change that adds code.
- The public API (options, `data-chart-*` attributes, CSS variables, `figure.tablechart`) stays as it is. A change to it needs the maintainer's approval and a line in `CHANGELOG.md`.
- A new public CSS variable goes on the CSS variables page, or `npm run check:variables` fails.
- CSS classes and variables over inline styles.

## Docs, demos, README and CHANGELOG

- Conditions, not orders: "If you want X, set Y.", not "Set Y."
- Plain how-to. No opinions or selling, and code is not a person (it does not "want" or "know").
- Short sentences, plain words, parentheses for asides. No em dashes.
- Headings name the feature or task.
- Words to avoid: "carry", "written against", "laid out" (say "rendered"), and "drawn" or "sits" for where something is (say "is" or "goes").
- For what happens in a chart, say series and category, not column and row.
- Docs examples get a class with a `+style.` block, never `style="…"`.
- A docs setting with an option and an attribute uses the `+setting()` mixin.
- CHANGELOG: the thing first, then a short reason only if needed. No lists of options.

## Git

The maintainer commits. Agents leave changes uncommitted.
