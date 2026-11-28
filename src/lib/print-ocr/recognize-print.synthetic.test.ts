import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { recognizePrint } from "./recognize-print";
import { validatePrintImage } from "./validate-print-image";

describe("OCR de imagem sintética em português", () => {
  it("devolve o texto e as coordenadas", async () => {
    const bytes = new Uint8Array(readFileSync(fileURLToPath(new URL("./fixtures/reserva-confirmada.png", import.meta.url))));
    const checked = validatePrintImage(bytes);
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;

    const page = await recognizePrint(bytes, {
      width: checked.width,
      height: checked.height,
      workerOptions: {
        langPath: fileURLToPath(new URL("../../../node_modules/@tesseract.js-data/por/4.0.0_best_int", import.meta.url)),
        gzip: true,
        cacheMethod: "none",
      },
    });

    const text = page.blocks.map((block) => block.text).join(" ");
    expect(text.toLowerCase()).toContain("confirmad");
    const block = page.blocks.find((item) => /confirmad/i.test(item.text));
    expect(block).toBeTruthy();
    expect(page.width).toBe(checked.width);
    expect(page.height).toBe(checked.height);
    expect(block && block.bounds.x1).toBeGreaterThan(block?.bounds.x0 ?? 0);
    expect(block && block.bounds.y1).toBeGreaterThan(block?.bounds.y0 ?? 0);
    expect(block && block.bounds.x0).toBeGreaterThanOrEqual(0);
    expect(block && block.bounds.y0).toBeGreaterThanOrEqual(0);
  }, 120000);
});
