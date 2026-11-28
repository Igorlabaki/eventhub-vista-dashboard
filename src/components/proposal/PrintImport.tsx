import { useRef, useState, type ReactElement } from "react";
import { createPortal } from "react-dom";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { PrintCapture, type PrintCaptureHandle } from "./PrintCapture";
import { PrintReviewView } from "./PrintReview";
import { suggestPrintFields } from "@/lib/print-ocr/suggest-print-fields";
import {
  reviewPrint,
  yearChoices,
  type FormSnapshot,
  type Modality,
  type ReviewPatch,
} from "@/lib/print-ocr/review-print";
import type { OcrPage } from "@/lib/print-ocr/ocr-types";

export function PrintImport({
  modality,
  snapshot,
  maxGuest,
  onApply,
}: {
  modality: Modality;
  snapshot: FormSnapshot;
  maxGuest?: number | null;
  onApply: (patch: ReviewPatch) => void;
}) {
  const captureRef = useRef<PrintCaptureHandle>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const [suggestions, setSuggestions] = useState<ReturnType<typeof suggestPrintFields> | null>(null);
  const [year, setYear] = useState<number | undefined>();
  const [session, setSession] = useState(0);
  const plan = suggestions
    ? reviewPrint({ modality, suggestions, snapshot, maxGuest, year })
    : null;

  const close = () => {
    setSuggestions(null);
    setYear(undefined);
    captureRef.current?.discard();
  };

  const onRecognized = (page: OcrPage | null) => {
    setYear(undefined);
    if (!page || !page.blocks.some((block) => block.text.trim())) {
      setSuggestions(null);
      return;
    }
    setSession((current) => current + 1);
    setSuggestions(suggestPrintFields(page));
  };

  return (
    <>
      <PrintCapture
        ref={captureRef}
        triggerRef={triggerRef}
        revealText={false}
        onRecognized={onRecognized}
      />
      {suggestions && plan && plan.rows.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          Nenhuma sugestão para revisar. Preencha o orçamento manualmente.
        </p>
      )}
      {plan && plan.rows.length > 0 && reviewLayer(
        <PrintReviewView
          key={session}
          plan={plan}
          year={year}
          years={yearChoices()}
          onYear={setYear}
          returnFocusRef={triggerRef}
          onCancel={close}
          onApply={() => {
            const fresh = reviewPrint({
              modality,
              suggestions: suggestions!,
              snapshot: snapshotRef.current,
              maxGuest,
              year,
            });
            onApply(fresh.patch);
            close();
          }}
        />,
      )}
    </>
  );
}

function reviewLayer(node: ReactElement) {
  if (typeof document === "undefined") return node;
  return createPortal(node, document.body);
}

export function applyReviewPatch<T extends FieldValues>(form: UseFormReturn<T>, patch: ReviewPatch) {
  const keys: Path<T>[] = [];
  const current = form.getValues();
  for (const [key, value] of Object.entries(patch)) {
    if (!value || !Object.prototype.hasOwnProperty.call(current, key)) continue;
    const path = key as Path<T>;
    keys.push(path);
    form.setValue(path, value as never, { shouldDirty: true, shouldValidate: false });
  }
  if (keys.length > 0) void form.trigger(keys);
}
