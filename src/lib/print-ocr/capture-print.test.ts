import { describe, expect, it } from "vitest";
import { idleCaptureState, pasteDecision, reduceCapture, type CaptureState } from "./capture-print";
import { printMessages } from "./print-messages";
import type { OcrPage } from "./ocr-types";

const page = (text: string): OcrPage => ({
  width: 10,
  height: 8,
  blocks: [{ text, bounds: { x0: 1, y0: 1, x1: 4, y1: 3 } }],
});

describe("captura do print", () => {
  it("aceita colar imagem só dentro da área", () => {
    const image = { kind: "file", type: "image/png", file: { name: "print.png" } };
    expect(pasteDecision(true, [image])).toEqual({ preventDefault: true, file: image.file });
    expect(pasteDecision(false, [image])).toEqual({ preventDefault: false, file: null });
  });

  it("deixa colar texto seguir para o campo", () => {
    expect(pasteDecision(true, [{ kind: "string", type: "text/plain", file: null }])).toEqual({
      preventDefault: false,
      file: null,
    });
  });

  it("arquivo inválido vira erro recuperável e não guarda página", () => {
    const next = reduceCapture(reading(1), { type: "invalid", generation: 1, message: printMessages.notImage });
    expect(next.page).toBeNull();
    expect(next.view).toEqual({ kind: "error", message: printMessages.notImage, previewUrl: null });
  });

  it("cancelar limpa imagem, texto e geração anterior", () => {
    const ready = reduceCapture(reading(2), { type: "done", generation: 2, page: page("Reserva") });
    const next = reduceCapture(ready, { type: "cancel", generation: 3 });
    expect(next).toEqual({ ...idleCaptureState, generation: 3 });
  });

  it("troca rápida descarta o resultado da leitura anterior", () => {
    let state = reduceCapture(idleCaptureState, { type: "start", generation: 1, previewUrl: "blob:primeira" });
    state = reduceCapture(state, { type: "start", generation: 2, previewUrl: "blob:segunda" });
    state = reduceCapture(state, { type: "done", generation: 1, page: page("atrasada") });
    expect(state.view).toMatchObject({ kind: "reading", previewUrl: "blob:segunda" });
    expect(state.page).toBeNull();
    state = reduceCapture(state, { type: "done", generation: 2, page: page("atual") });
    expect(state.page?.blocks[0].text).toBe("atual");
    expect(state.view).toMatchObject({ kind: "ready", text: "atual", previewUrl: "blob:segunda" });
  });

  it("resultado sem texto fica vazio", () => {
    const next = reduceCapture(reading(1), {
      type: "done",
      generation: 1,
      page: { width: 4, height: 4, blocks: [] },
    });
    expect(next.view).toEqual({ kind: "empty", previewUrl: "blob:atual" });
  });
});

function reading(generation: number): CaptureState {
  return {
    generation,
    page: null,
    view: { kind: "reading", progress: 0.2, previewUrl: "blob:atual" },
  };
}
