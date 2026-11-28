import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const coreFiles = [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
];

export function syncOcrAssets(projectRoot = root) {
  const out = path.join(projectRoot, "public", "ocr");
  mkdirSync(path.join(out, "core"), { recursive: true });
  mkdirSync(path.join(out, "lang"), { recursive: true });
  mkdirSync(path.join(out, "licenses"), { recursive: true });

  copyFileSync(
    path.join(projectRoot, "node_modules", "tesseract.js", "dist", "worker.min.js"),
    path.join(out, "worker.min.js"),
  );
  for (const name of coreFiles) {
    copyFileSync(
      path.join(projectRoot, "node_modules", "tesseract.js-core", name),
      path.join(out, "core", name),
    );
  }
  copyFileSync(
    path.join(projectRoot, "node_modules", "@tesseract.js-data", "por", "4.0.0_best_int", "por.traineddata.gz"),
    path.join(out, "lang", "por.traineddata.gz"),
  );
  copyFileSync(
    path.join(projectRoot, "node_modules", "tesseract.js", "LICENSE.md"),
    path.join(out, "licenses", "tesseract.js.Apache-2.0.md"),
  );
  copyFileSync(
    path.join(projectRoot, "node_modules", "tesseract.js", "dist", "worker.min.js.LICENSE.txt"),
    path.join(out, "licenses", "worker.min.js.LICENSE.txt"),
  );
  copyFileSync(
    path.join(projectRoot, "node_modules", "tesseract.js-core", "LICENSE"),
    path.join(out, "licenses", "tesseract.js-core.Apache-2.0.txt"),
  );
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  syncOcrAssets();
}
