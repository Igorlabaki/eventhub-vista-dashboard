import { describe, expect, it } from "vitest";
import { browserOcrWorkerOptions } from "./ocr-assets";

describe("assets de OCR na mesma origem", () => {
  it("aponta worker, núcleo e idioma para caminhos do próprio frontend", () => {
    const options = browserOcrWorkerOptions();
    expect(options).toEqual({
      workerPath: "/ocr/worker.min.js",
      corePath: "/ocr/core",
      langPath: "/ocr/lang",
      workerBlobURL: false,
      gzip: true,
      cacheMethod: "none",
    });
    const paths = [options.workerPath, options.corePath, options.langPath];
    expect(paths.every((assetPath) => assetPath?.startsWith("/"))).toBe(true);
    expect(paths.join(" ")).not.toMatch(/jsdelivr|unpkg|http:|https:/);
  });
});
