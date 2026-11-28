import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));

describe("cópia dos assets de OCR", () => {
  it("coloca worker, núcleo, idioma e licenças na pasta pública", () => {
    execFileSync(process.execPath, ["scripts/sync-ocr-assets.mjs"], { cwd: root });
    const required = [
      "public/ocr/worker.min.js",
      "public/ocr/core/tesseract-core-lstm.wasm.js",
      "public/ocr/core/tesseract-core-simd-lstm.wasm.js",
      "public/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js",
      "public/ocr/lang/por.traineddata.gz",
      "public/ocr/licenses/tesseract.js.Apache-2.0.md",
      "public/ocr/licenses/tesseract.js-core.Apache-2.0.txt",
      "public/ocr/licenses/worker.min.js.LICENSE.txt",
    ];
    for (const relative of required) {
      const file = path.join(root, relative);
      expect(existsSync(file), relative).toBe(true);
      expect(statSync(file).size, relative).toBeGreaterThan(100);
    }
  });
});
