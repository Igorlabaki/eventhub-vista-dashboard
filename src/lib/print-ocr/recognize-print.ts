import { createWorker } from "tesseract.js";
import { browserOcrWorkerOptions, type OcrWorkerOptions } from "./ocr-assets";
import type { OcrBlock, OcrBounds, OcrPage } from "./ocr-types";

type RecognizeImage = Blob | Uint8Array;

export async function recognizePrint(
  image: RecognizeImage,
  options: {
    width: number;
    height: number;
    signal?: AbortSignal;
    onProgress?: (progress: number) => void;
    workerOptions?: OcrWorkerOptions;
  },
): Promise<OcrPage> {
  const { signal } = options;
  const cancellation = () => new DOMException("A leitura foi cancelada.", "AbortError");
  if (signal?.aborted) throw cancellation();

  let fail!: (error: Error) => void;
  const interrupted = new Promise<never>((_resolve, reject) => { fail = reject; });
  const abort = () => fail(cancellation());
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => fail(new Error("Tempo limite da leitura atingido.")), 60_000);
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let finished = false;

  const read = async (): Promise<OcrPage> => {
    worker = await createWorker("por", 1, {
      ...(options.workerOptions ?? browserOcrWorkerOptions()),
      logger: (message) => {
        if (!finished && message.status === "recognizing text" && typeof message.progress === "number") {
          options.onProgress?.(message.progress);
        }
      },
      errorHandler: () => fail(new Error("Falha no leitor de imagens.")),
    });
    if (finished) {
      await worker.terminate();
      throw cancellation();
    }
    await worker.setParameters({ user_defined_dpi: "300" });
    if (finished) throw cancellation();
    const result = await worker.recognize(image as Blob, {}, { blocks: true });
    return { width: options.width, height: options.height, blocks: blocksFrom(result.data.blocks) };
  };

  try {
    return await Promise.race([read(), interrupted]);
  } finally {
    finished = true;
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
    await worker?.terminate();
  }
}

function blocksFrom(blocks: OcrSource[] | null | undefined): OcrBlock[] {
  if (!blocks) return [];
  return blocks.flatMap((block) => {
    const lines = block.paragraphs?.flatMap((paragraph) => paragraph.lines ?? []) ?? [];
    return (lines.length ? lines : [block]).flatMap((item) => toBlock(item));
  });
}

type OcrSource = {
  text?: string | null;
  bbox?: Partial<OcrBounds> | null;
  paragraphs?: Array<{ lines?: OcrSource[] | null }> | null;
};

function toBlock(item: OcrSource): OcrBlock[] {
  const text = item.text?.trim() ?? "";
  if (!text || !isBounds(item.bbox)) return [];
  return [{ text, bounds: item.bbox }];
}

function isBounds(bounds: Partial<OcrBounds> | null | undefined): bounds is OcrBounds {
  return !!bounds
    && typeof bounds.x0 === "number"
    && typeof bounds.y0 === "number"
    && typeof bounds.x1 === "number"
    && typeof bounds.y1 === "number";
}
