import { readFileSync, readdirSync } from "node:fs";
import { createRef, type RefObject } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrintCaptureView } from "./PrintCapture";
import { printMessages } from "@/lib/print-ocr/print-messages";

describe("área de importação do print", () => {
  it("mostra seletor, progresso, vazio e erro recuperável", () => {
    const inputRef = createRef<HTMLInputElement>();
    const idle = render(inputRef, { kind: "idle" });
    expect(idle).toContain("Selecionar imagem");
    expect(idle).toContain(printMessages.idle);
    expect(idle).toContain("image/png,image/jpeg");
    expect(idle).toContain('tabindex="0"');

    const reading = render(inputRef, { kind: "reading", progress: 0.5, previewUrl: "blob:print" });
    expect(reading).toContain(printMessages.reading);
    expect(reading).toContain("Cancelar");
    expect(reading).toContain('role="progressbar"');
    expect(reading).toContain("Progresso da leitura do print");

    const empty = render(inputRef, { kind: "empty", previewUrl: "blob:print" });
    expect(empty).toContain(printMessages.empty);

    const error = render(inputRef, { kind: "error", message: printMessages.notImage, previewUrl: null });
    expect(error).toContain(printMessages.notImage);
    expect(error).toContain("Tentar de novo");
    expect(error).toContain('role="alert"');
  });

  it("não envia o print nem registra o conteúdo", () => {
    const files = [
      new URL("./PrintCapture.tsx", import.meta.url),
      ...readdirSync(new URL("../../lib/print-ocr/", import.meta.url))
        .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
        .map((name) => new URL(`../../lib/print-ocr/${name}`, import.meta.url)),
    ];
    const source = files.map((file) => readFileSync(file, "utf8")).join("\n");
    expect(source).not.toMatch(/axios|XMLHttpRequest|FormData|console\.(log|debug|info|warn|error)|fetch\(/);
    expect(source).not.toMatch(/document\.addEventListener\(\s*["']paste["']/);
    expect(source).toContain("URL.revokeObjectURL");
    expect(source).toContain("abort(");
  });
});

function render(inputRef: RefObject<HTMLInputElement>, view: Parameters<typeof PrintCaptureView>[0]["view"]) {
  return renderToStaticMarkup(
    <PrintCaptureView
      view={view}
      inputRef={inputRef}
      onPaste={() => false}
      onSelect={() => undefined}
      onCancel={() => undefined}
      onRetry={() => undefined}
    />,
  );
}
