import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  firstSelectedFile,
  idleCaptureState,
  pasteDecision,
  reduceCapture,
  type CaptureView,
} from "@/lib/print-ocr/capture-print";
import type { OcrPage } from "@/lib/print-ocr/ocr-types";
import { printMessages } from "@/lib/print-ocr/print-messages";
import { recognizePrint } from "@/lib/print-ocr/recognize-print";
import { validatePrintImage } from "@/lib/print-ocr/validate-print-image";

export type PrintCaptureHandle = {
  discard: () => void;
};

type PrintCaptureProps = {
  onRecognized?: (page: OcrPage | null) => void;
  revealText?: boolean;
  triggerRef?: RefObject<HTMLButtonElement | null>;
};

export const PrintCapture = forwardRef<PrintCaptureHandle, PrintCaptureProps>(function PrintCapture({
  onRecognized,
  revealText = true,
  triggerRef,
}, ref) {
  const [state, setState] = useState(idleCaptureState);
  const generationRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const previewRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onRecognizedRef = useRef(onRecognized);
  onRecognizedRef.current = onRecognized;

  useEffect(() => () => {
    abortRef.current?.abort();
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  const releasePreview = () => {
    if (!previewRef.current) return;
    URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
  };

  const publish = (page: OcrPage | null) => {
    onRecognizedRef.current?.(page);
  };

  const start = async (file: File) => {
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    releasePreview();
    publish(null);

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (generation !== generationRef.current) return;
    const checked = validatePrintImage(bytes);
    if (!checked.ok) {
      setState((current) => reduceCapture(current, { type: "invalid", generation, message: checked.message }));
      publish(null);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    if (generation !== generationRef.current) {
      URL.revokeObjectURL(previewUrl);
      return;
    }
    previewRef.current = previewUrl;
    setState((current) => reduceCapture(current, { type: "start", generation, previewUrl }));

    try {
      const page = await recognizePrint(file, {
        width: checked.width,
        height: checked.height,
        signal: controller.signal,
        onProgress: (progress) => {
          setState((current) => reduceCapture(current, { type: "progress", generation, progress }));
        },
      });
      if (generation !== generationRef.current || controller.signal.aborted) return;
      setState((current) => reduceCapture(current, { type: "done", generation, page }));
      publish(page);
    } catch {
      if (generation !== generationRef.current || controller.signal.aborted) return;
      setState((current) => reduceCapture(current, { type: "fail", generation, message: printMessages.unreadable }));
      publish(null);
    }
  };

  const cancel = () => {
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    abortRef.current?.abort();
    abortRef.current = null;
    releasePreview();
    setState((current) => reduceCapture(current, { type: "cancel", generation }));
    publish(null);
  };

  useImperativeHandle(ref, () => ({ discard: cancel }));

  return (
    <PrintCaptureView
      view={state.view}
      inputRef={inputRef}
      triggerRef={triggerRef}
      revealText={revealText}
      onPaste={(items) => {
        const decision = pasteDecision(true, items);
        if (decision.file) void start(decision.file);
        return decision.preventDefault;
      }}
      onSelect={(file) => {
        if (file) void start(file);
      }}
      onCancel={cancel}
      onRetry={() => inputRef.current?.click()}
    />
  );
});

export function PrintCaptureView({
  view,
  onPaste,
  onSelect,
  onCancel,
  onRetry,
  inputRef,
  triggerRef,
  revealText = true,
}: {
  view: CaptureView;
  onPaste: (items: { kind: string; type: string; file: File | null }[]) => boolean;
  onSelect: (file: File | null) => void;
  onCancel: () => void;
  onRetry: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  revealText?: boolean;
}) {
  const previewUrl = "previewUrl" in view ? view.previewUrl : null;
  return (
    <section
      tabIndex={0}
      aria-label="Importar print do orçamento"
      className="rounded-md border border-input bg-background p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      onPaste={(event) => {
        const items = Array.from(event.clipboardData.items, (item) => ({
          kind: item.kind,
          type: item.type,
          file: item.getAsFile(),
        }));
        if (onPaste(items)) event.preventDefault();
      }}
    >
      <p className="text-sm text-muted-foreground">{printMessages.idle}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" ref={triggerRef} onClick={() => inputRef.current?.click()}>
          Selecionar imagem
        </Button>
        {view.kind !== "idle" && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        className="sr-only"
        aria-label="Arquivo PNG ou JPEG"
        onChange={(event) => {
          onSelect(firstSelectedFile(event.target.files));
          event.target.value = "";
        }}
      />
      {view.kind === "reading" && (
        <div className="mt-4 space-y-2" aria-live="polite">
          <p className="text-sm">{printMessages.reading}</p>
          <Progress value={Math.round(view.progress * 100)} aria-label="Progresso da leitura do print" />
        </div>
      )}
      {view.kind === "error" && (
        <div className="mt-4 space-y-2" role="alert">
          <p className="text-sm">{view.message}</p>
          <Button type="button" variant="secondary" onClick={onRetry}>
            Tentar de novo
          </Button>
        </div>
      )}
      {view.kind === "empty" && (
        <p className="mt-4 text-sm" aria-live="polite">{printMessages.empty}</p>
      )}
      {view.kind === "ready" && revealText && (
        <p className="mt-4 whitespace-pre-wrap text-sm" aria-live="polite">{view.text}</p>
      )}
      {previewUrl && (
        <img src={previewUrl} alt="Print selecionado" className="mt-4 max-h-48 rounded-md border border-input" />
      )}
    </section>
  );
}
