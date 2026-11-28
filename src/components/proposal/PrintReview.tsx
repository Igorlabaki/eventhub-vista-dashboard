import { useEffect, useRef, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { nextFocusIndex, reviewKeyAction, type ReviewPlan, type ReviewTone } from "@/lib/print-ocr/review-print";

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

export function PrintReviewView({
  plan,
  year,
  years,
  onYear,
  onApply,
  onCancel,
  returnFocusRef,
}: {
  plan: ReviewPlan;
  year?: number;
  years: number[];
  onYear: (year: number) => void;
  onApply: () => void;
  onCancel: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const returnFocus = useRef(returnFocusRef);
  returnFocus.current = returnFocusRef;
  const canApply = Object.keys(plan.patch).length > 0;

  useEffect(() => {
    const node = panelRef.current;
    if (!node) return;
    const items = () => focusable(node);
    (items()[0] ?? node).focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (target?.tagName !== "BUTTON") event.preventDefault();
        return;
      }
      const action = reviewKeyAction(event.key);
      if (action === "close") {
        event.preventDefault();
        event.stopPropagation();
        onCancelRef.current();
        return;
      }
      if (action !== "cycle") return;
      const list = items();
      if (!list.length) return;
      event.preventDefault();
      const index = list.indexOf(document.activeElement as HTMLElement);
      const next = list[nextFocusIndex(list.length, index, event.shiftKey)];
      next?.focus();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      returnFocus.current?.current?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80" onClick={onCancel} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-review-title"
        aria-describedby="print-review-lead"
        tabIndex={-1}
        className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg border bg-background p-6 shadow-lg outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="print-review-title" className="text-lg font-semibold">Revisar sugestões do print</h2>
        <p id="print-review-lead" className="mt-1 text-sm text-muted-foreground">
          Nada é aplicado antes da confirmação. A imagem fica só neste navegador.
        </p>
        {plan.needsYear && (
          <div className="mt-4">
            <label htmlFor="print-review-year" className="text-sm font-medium">Ano da data</label>
            <select
              id="print-review-year"
              className="mt-1 flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={year ?? ""}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isInteger(next) && next >= 2000) onYear(next);
              }}
            >
              <option value="">Escolha o ano</option>
              {years.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        )}
        <ul aria-label="Sugestões do print" className="mt-4 divide-y">
          {plan.rows.map((row) => (
            <li key={row.id} className="py-3">
              <p className="text-sm font-medium">{row.label}</p>
              <p className="text-sm">{row.suggestion}</p>
              <p className="text-sm">
                <span className="font-medium">{toneLabel(row.tone)}</span>
                {row.detail ? ` ${row.detail}` : ""}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="min-h-11" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="button" className="min-h-11" onClick={onApply} disabled={!canApply}>
            Aplicar sugestões
          </Button>
        </div>
      </div>
    </div>
  );
}

function toneLabel(tone: ReviewTone): string {
  if (tone === "apply") return "Pronta para aplicar";
  if (tone === "kept") return "Mantida";
  return "Pendente";
}

function focusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => !element.hasAttribute("disabled"));
}
