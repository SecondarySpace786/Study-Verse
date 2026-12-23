import { cpSync, existsSync, mkdirSync, readdirSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const target = "public/vendor";
const pdfjs = realpathSync("node_modules/pdfjs-dist");
const tesseract = realpathSync("node_modules/tesseract.js");
const core = dirname(createRequire(join(tesseract, "package.json")).resolve("tesseract.js-core/package.json"));

mkdirSync(`${target}/pdfjs`, { recursive: true });
mkdirSync(`${target}/tesseract`, { recursive: true });

cpSync(join(pdfjs, "build/pdf.worker.min.mjs"), `${target}/pdfjs/pdf.worker.min.mjs`);
for (const folder of ["wasm", "cmaps", "standard_fonts", "iccs"]) {
  if (existsSync(join(pdfjs, folder))) cpSync(join(pdfjs, folder), `${target}/pdfjs/${folder}`, { recursive: true });
}

cpSync(join(tesseract, "dist/worker.min.js"), `${target}/tesseract/worker.min.js`);
for (const file of readdirSync(core).filter((name) => name.endsWith("-lstm.wasm.js"))) {
  cpSync(join(core, file), `${target}/tesseract/core/${file}`);
}
