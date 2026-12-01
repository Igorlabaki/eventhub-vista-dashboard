import { beforeEach, describe, expect, it, vi } from "vitest";

const createWorker = vi.hoisted(() => vi.fn());

vi.mock("tesseract.js", () => ({
  createWorker,
}));

import { recognizePrint } from "./recognize-print";

describe("leitura local do print", () => {
  beforeEach(() => {
    createWorker.mockReset();
  });

  it("pede português, blocos e os assets da mesma origem, sem registrar o texto", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const recognize = vi.fn(async () => {
      const logger = createWorker.mock.calls[0][2].logger as (message: { status?: string; progress?: number }) => void;
      logger({ status: "loading language traineddata", progress: 0.2 });
      logger({ status: "recognizing text", progress: 0.4 });
      return {
        data: {
          blocks: [
            { text: " Reserva ", bbox: { x0: 1, y0: 2, x1: 9, y1: 8 } },
            { text: "   ", bbox: { x0: 0, y0: 0, x1: 1, y1: 1 } },
          ],
        },
      };
    });
    const terminate = vi.fn(async () => undefined);
    createWorker.mockResolvedValue({
      setParameters: vi.fn(async () => undefined),
      recognize,
      terminate,
    });
    const onProgress = vi.fn();

    const page = await recognizePrint(new Uint8Array([1, 2, 3]), {
      width: 20,
      height: 10,
      onProgress,
    });

    expect(createWorker).toHaveBeenCalledWith("por", 1, expect.objectContaining({
      workerPath: "/ocr/worker.min.js",
      corePath: "/ocr/core",
      langPath: "/ocr/lang",
      workerBlobURL: false,
      gzip: true,
    }));
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith(0.4);
    expect(recognize).toHaveBeenCalledWith(expect.anything(), {}, { blocks: true });
    expect(page).toEqual({
      width: 20,
      height: 10,
      blocks: [{ text: "Reserva", bounds: { x0: 1, y0: 2, x1: 9, y1: 8 } }],
    });
    expect(log).not.toHaveBeenCalled();
    expect(terminate).toHaveBeenCalled();
    log.mockRestore();
  });

  it("prefere as linhas do bloco para conservar o cabeçalho", async () => {
    const recognize = vi.fn(async () => ({
      data: {
        blocks: [{
          text: "Ana\n16/12",
          bbox: { x0: 0, y0: 0, x1: 40, y1: 80 },
          paragraphs: [{
            lines: [
              { text: "Ana", bbox: { x0: 0, y0: 0, x1: 40, y1: 16 } },
              { text: "16/12", bbox: { x0: 0, y0: 40, x1: 40, y1: 56 } },
            ],
          }],
        }],
      },
    }));
    createWorker.mockResolvedValue({
      setParameters: vi.fn(async () => undefined),
      recognize,
      terminate: vi.fn(async () => undefined),
    });

    const page = await recognizePrint(new Uint8Array([1]), { width: 40, height: 80 });
    expect(page.blocks).toEqual([
      { text: "Ana", bounds: { x0: 0, y0: 0, x1: 40, y1: 16 } },
      { text: "16/12", bounds: { x0: 0, y0: 40, x1: 40, y1: 56 } },
    ]);
  });

  it("não inicia o worker se a leitura já foi cancelada", async () => {
    const signal = AbortSignal.abort();
    await expect(recognizePrint(new Uint8Array([1]), { width: 1, height: 1, signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(createWorker).not.toHaveBeenCalled();
  });
});

it("encerra a operação mesmo quando o OCR nunca responde após cancelar", async () => {
  const controller = new AbortController();
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => { markStarted = resolve; });
  const terminate = vi.fn(async () => undefined);
  createWorker.mockResolvedValue({
    setParameters: vi.fn(async () => undefined),
    recognize: () => {
      markStarted();
      return new Promise(() => undefined);
    },
    terminate,
  });
  const pending = recognizePrint(new Uint8Array([1]), {
    width: 1, height: 1, signal: controller.signal,
  });
  await started;
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(terminate).toHaveBeenCalledTimes(1);
});
