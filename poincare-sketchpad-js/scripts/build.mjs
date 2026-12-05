import { build } from "esbuild";

const common = { entryPoints: ["src/index.ts"], bundle: true, target: "es2020", legalComments: "none" };

await build({
  ...common,
  format: "iife",
  globalName: "PoincareSketchpad",
  minify: true,
  outfile: "dist/poincare-sketchpad.min.js",
});
await build({ ...common, format: "esm", outfile: "dist/poincare-sketchpad.js" });
