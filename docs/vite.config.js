import { defineConfig } from 'vite';
import { resolve } from "path";
import { readFileSync } from "fs";
import vituum from "vituum";
import pug from '@vituum/vite-plugin-pug';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import sitemap from './plugins/sitemap.js';

const SITE_URL = 'https://martinomagnifico.github.io/tablechart/';
// The version of the library, for the docs as `version`.
const { version } = JSON.parse(readFileSync(resolve(import.meta.dirname, '../package.json'), 'utf8'));

export default defineConfig(({ mode }) => {
	const isDev = mode === 'development';
    const isProd = mode === 'production';

	return {
		base: isProd ? '/tablechart/' : '/',
		build: {
	        outDir: "dist",
	        emptyOutDir: false,
			// Browsers that support light-dark(), so the build does not rewrite it.
			cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5', 'ios17.5'],
	        rollupOptions: {
	            input: [
					resolve(import.meta.dirname, "src/views/**/[!_]*.pug"),
	                resolve(import.meta.dirname, "src/assets/styles/[!_]*.scss"),
	                resolve(import.meta.dirname, "src/assets/scripts/[!_]*.js")
	            ],
	            output: {
	                entryFileNames: (chunkInfo) => {
	                    if (chunkInfo.name === 'main') {
	                        return "assets/scripts/main.js";
	                    }
	                    if (chunkInfo.name === 'copybutton') {
	                        return "assets/scripts/copybutton.js";
	                    }
	                    return "assets/scripts/[name].js";
	                },
	                assetFileNames: (assetInfo) => {
	                    if (/\.css$/.test(assetInfo.names[0])) {
	                        return "assets/style/[name].[ext]";
	                    }
	                    return "assets/[name].[ext]";
	                },
	            }
	        },
	    },
		plugins: [
			sitemap({ siteUrl: SITE_URL, viewsDir: resolve(import.meta.dirname, 'src/views') }),
			{
				name: 'og-url',
				transformIndexHtml(html, ctx) {
					const path = (ctx.path || '/')
						.replace(/^\//, '')
						.replace(/^src\/views\//, '')
						.replace(/\.pug\.html$/, '.html');
					const url = SITE_URL + (path === 'index.html' ? '' : path);
					return html.replace(
						'<meta property="og:type"',
						`<meta property="og:url" content="${url}">\n<link rel="canonical" href="${url}">\n<meta property="og:type"`
					);
				},
			},
			{
				name: 'pug-full-reload',
				configureServer(server) {
					server.watcher.add(resolve(import.meta.dirname, 'src/**/*.pug'));
					server.watcher.add(resolve(import.meta.dirname, 'src/data/*.json'));
				},
				handleHotUpdate({ file, server, modules }) {
					// The pug plugin reads src/data/*.json again on each render, so the sidebar follows nav.json.
					if (file.endsWith('.pug') || /src\/data\/[^/]+\.json$/.test(file)) {
						modules.forEach(mod => server.moduleGraph.invalidateModule(mod));
						server.moduleGraph.invalidateAll();
						const hot = server.hot ?? server.ws;
						setTimeout(() => hot.send({ type: 'full-reload' }), 150);
					}
				}
			},
            // The packages are installed in the root, as docs is a workspace of it.
            viteStaticCopy({
                targets: [
                { src: '../dist/tablechart.js', dest: 'lib' },
                { src: '../dist/tablechart-additional-types.js', dest: 'lib' },
                { src: '../dist/tablechart-summary.js', dest: 'lib' },
                { src: '../dist/tablechart-patterns.js', dest: 'lib' },
                { src: '../dist/tablechart.css', dest: 'lib' },
                { src: '../dist/tablechart-factory.js', dest: 'lib' },
                { src: '../dist/tablechart-factory.css', dest: 'lib' },
                { src: '../dist/tablechart-factory-additional-types.js', dest: 'lib' },
                { src: '../node_modules/panelset/dist/panelset.js', dest: 'lib' },
                { src: '../node_modules/panelset/dist/panelset.css', dest: 'lib' },
                { src: '../node_modules/@highlightjs/cdn-assets/highlight.min.js', dest: 'lib' },
                { src: '../node_modules/@highlightjs/cdn-assets/styles/github.min.css', dest: 'lib' },
                { src: '../node_modules/@highlightjs/cdn-assets/styles/github-dark.min.css', dest: 'lib' },
                { src: '../node_modules/highlightjs-line-numbers.js/dist/highlightjs-line-numbers.min.js', dest: 'lib' }
                ]
            }),
			vituum({
	            pages: {
	                dir: "src/views",
	                normalizeBasePath: true,
	            },
	        }),
	        pug({
	            root: "src",
				globals: {
					isProd: isProd,
					basePath: isProd ? '/tablechart/' : '/',
					siteUrl: SITE_URL, // absolute, for Open Graph: a relative og:image is ignored
					version,
					url: (h) => (isProd ? '/tablechart/' : '/') + String(h).replace(/^\//, ''),
				},
	            options: {
	                pretty: true,
	                cache: false,
	                doctype: 'html',
	            }
	        })
		],
	    server: {
	        host: true,
	        // The Mac by its Tailscale name, such as my-mac.tail1234.ts.net, from the user's own devices.
	        allowedHosts: [".ts.net"],
	        open: "index.html",
	    },
		css: {
	        preprocessorOptions: {
	            scss: {
	                api: "modern"
	            }
	        }
	    },
		resolve: {
			// PanelSet comes from npm, for the sidebar and tabs. Tablechart is this
			// project's own library: its source while developing, its build otherwise.
			// Exact names, so the additional types do not resolve inside the main entry.
			alias: [
				// The source imports its own stylesheet; the docs have a copy that skips the charts of the factory.
				...(isDev ? [{ find: /^\.\.\/\.\.\/style\/tablechart\.scss$/, replacement: resolve(import.meta.dirname, 'src/assets/styles/_tablechart-source.scss') }] : []),
				{
					find: /^@martinomagnifico\/tablechart\/summary$/,
					replacement: isDev
						? resolve(import.meta.dirname, '../src/js/summary.ts')
						: resolve(import.meta.dirname, '../dist/tablechart-summary.mjs')
				},
				{
					find: /^@martinomagnifico\/tablechart\/patterns$/,
					replacement: isDev
						? resolve(import.meta.dirname, '../src/js/patterns.ts')
						: resolve(import.meta.dirname, '../dist/tablechart-patterns.mjs')
				},
				{
					find: /^@martinomagnifico\/tablechart\/additional-types$/,
					replacement: isDev
						? resolve(import.meta.dirname, '../src/js/additional-types.ts')
						: resolve(import.meta.dirname, '../dist/tablechart-additional-types.mjs')
				},
				{
					find: /^@martinomagnifico\/tablechart$/,
					replacement: isDev
						? resolve(import.meta.dirname, '../src/js/index.ts')
						: resolve(import.meta.dirname, '../dist/tablechart.mjs')
				}
			]
		}
	};
});