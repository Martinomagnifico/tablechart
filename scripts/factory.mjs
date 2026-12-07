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

// The additional types in a script of their own, after the one of the factory.
await build({
	configFile: false,
	logLevel: "warn",
	build: {
		lib: { entry: resolve(root, "src/factory/additional-types.iife.ts"), name: "TablechartFactoryTypes", formats: ["iife"], fileName: () => "tablechart-factory-additional-types.js" },
		// The helpers of the factory come from `TablechartFactory.kit`, so this script has no copy of them.
		rollupOptions: { external: (id) => /[/\\]factory[/\\]kit(\.ts)?$/.test(id), output: { globals: (id) => (/[/\\]kit(\.ts)?$/.test(id) ? "TablechartFactory.kit" : id) } },
		outDir: resolve(root, "dist"),
		emptyOutDir: false,
		minify: "terser",
		terserOptions: { compress: { passes: 3 } },
		target: "es2020",
	},
});

for (const file of ["tablechart-factory.js", "tablechart-factory.css", "tablechart-factory-additional-types.js"]) {
	const code = readFileSync(resolve(root, "dist", file));
	console.log(`${file}: ${(code.length / 1000).toFixed(1)} kB, ${(gzipSync(code).length / 1000).toFixed(1)} kB gzipped`);
}
