// Builds the factory on its own: dist/tablechart-factory.js for a script tag, and its stylesheet; then prints the sizes.
import { build } from "vite";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const root = resolve(import.meta.dirname, "..");

await build({
	configFile: false,
	logLevel: "warn",
	build: {
		lib: { entry: resolve(root, "src/factory/index.ts"), name: "TablechartFactory", formats: ["iife"], fileName: () => "tablechart-factory.js", cssFileName: "tablechart-factory" },
		outDir: resolve(root, "dist"),
		emptyOutDir: false,
		minify: "terser",
		terserOptions: { compress: { passes: 3 } },
		target: "es2020",
	},
});

for (const file of ["tablechart-factory.js", "tablechart-factory.css"]) {
	const code = readFileSync(resolve(root, "dist", file));
	console.log(`${file}: ${(code.length / 1000).toFixed(1)} kB, ${(gzipSync(code).length / 1000).toFixed(1)} kB gzipped`);
}
