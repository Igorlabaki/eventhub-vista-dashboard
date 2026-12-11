import { useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { EVENT_CATEGORY_OPTIONS } from "@/lib/event-category";
import { PANEL_TRAFFIC_SOURCE_OPTIONS } from "@/components/proposal/forms/constants";
import { formatWhatsapp } from "@/lib/whatsapp-mask";
import {
  editedReviewPatch,
  nextFocusIndex,
  reviewKeyAction,
  reviewTimeChoices,
  type ApplyField,
  type FormSnapshot,
  type ReviewEdits,
  type ReviewIssue,
  type ReviewPlan,
  type ReviewRow,
  type ReviewTone,
} from "@/lib/print-ocr/review-print";

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])";
const FIELD = "mt-1 flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function PrintReviewView({
  plan,
  snapshot,
  maxGuest,
  year,
  years,
  onYear,
  onApply,
  onCancel,
  returnFocusRef,
}: {
  plan: ReviewPlan;
  snapshot: FormSnapshot;
  maxGuest?: number | null;
  year?: number;
  years: number[];
  onYear: (year: number) => void;
  onApply: (patch: ReviewPlan["patch"]) => void;
  onCancel: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const returnFocus = useRef(returnFocusRef);
  returnFocus.current = returnFocusRef;
  const [edits, setEdits] = useState<ReviewEdits>({});
  const [tried, setTried] = useState(false);
  const outcome = editedReviewPatch({ plan, edits, snapshot, maxGuest });
  const issues = tried ? outcome.issues : [];
  const canApply = plan.rows.some((row) => row.control !== "none" && shownValue(row, edits).trim());

  useEffect(() => {
    const node = panelRef.current;
    if (!node) return;
    const items = () => focusable(node);
    (items()[0] ?? node).focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (target?.tagName !== "BUTTON" && target?.tagName !== "SELECT") event.preventDefault();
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

  const change = (id: ApplyField, value: string) => {
    setEdits((current) => ({ ...current, [id]: value }));
  };

  const apply = () => {
    const next = editedReviewPatch({ plan, edits, snapshot, maxGuest });
    setTried(true);
    if (next.issues.length > 0 || Object.keys(next.patch).length === 0) return;
    onApply(next.patch);
  };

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
          Nada é aplicado antes da confirmação. Corrija os valores aqui, se precisar. A imagem fica só neste navegador.
        </p>
        {plan.needsYear && (
          <div className="mt-4">
            <label htmlFor="print-review-year" className="text-sm font-medium">Ano da data</label>
            <select
              id="print-review-year"
              className={FIELD}
              value={year ?? ""}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isInteger(next) && next >= 2000) {
                  const date = plan.rows.find((row) => row.control === "date" && row.choices);
                  if (date && date.choices?.some((choice) => choice.value === edits[date.id])) {
                    setEdits(({ [date.id]: _selected, ...rest }) => rest);
                  }
                  onYear(next);
                }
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
            <ReviewLine
              key={row.id}
              row={row}
              modality={plan.modality}
              maxGuest={maxGuest}
              value={shownValue(row, edits)}
              included={Object.prototype.hasOwnProperty.call(outcome.patch, row.id)}
              issue={issues.find((item) => item.id === row.id)}
              onChange={change}
            />
          ))}
        </ul>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="min-h-11" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="button" className="min-h-11" onClick={apply} disabled={!canApply}>
            Aplicar sugestões
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReviewLine({
  row,
  modality,
  maxGuest,
  value,
  included,
  issue,
  onChange,
}: {
  row: ReviewRow;
  modality: ReviewPlan["modality"];
  maxGuest?: number | null;
  value: string;
  included: boolean;
  issue?: ReviewIssue;
  onChange: (id: ApplyField, value: string) => void;
}) {
  const statusId = `print-review-${row.id}-status`;
  const status = lineStatus(row, value, included, issue);
  return (
    <li className="py-3">
      {row.control === "none" ? (
        <>
          <p className="text-sm font-medium">{row.label}</p>
          <p className="text-sm">{row.suggestion}</p>
        </>
      ) : (
        <ReviewControlField
          row={row}
          modality={modality}
          maxGuest={maxGuest}
          value={value}
          invalid={Boolean(issue)}
          describedBy={statusId}
          onChange={onChange}
        />
      )}
      <p id={statusId} className={issue ? "text-sm text-destructive" : "text-sm"}>
        {status.strong ? <span className="font-medium">{status.strong}</span> : null}
        {status.strong && status.rest ? " " : ""}
        {status.rest}
      </p>
    </li>
  );
}

function ReviewControlField({
  row,
  modality,
  maxGuest,
  value,
  invalid,
  describedBy,
  onChange,
}: {
  row: ReviewRow;
  modality: ReviewPlan["modality"];
  maxGuest?: number | null;
  value: string;
  invalid: boolean;
  describedBy: string;
  onChange: (id: ApplyField, value: string) => void;
}) {
  const id = `print-review-${row.id}`;
  const described = { "aria-invalid": invalid || undefined, "aria-describedby": describedBy };
  return (
    <>
      <label htmlFor={id} className="text-sm font-medium">{row.label}</label>
      <p className="text-sm text-muted-foreground">{row.suggestion}</p>
      {!!row.choices?.length && (
        <select
          aria-label={row.label + " — opções do print"}
          className={FIELD}
          value={row.choices.some((choice) => choice.value === value) ? value : ""}
          onChange={(event) => onChange(row.id, event.target.value)}
          {...described}
        >
          <option value="">Escolha uma opção</option>
          {row.choices.map((choice) => (
            <option key={choice.value} value={choice.value}>{choice.label}</option>
          ))}
        </select>
      )}
      {row.control === "text" && (
        <input
          id={id}
          className={FIELD}
          type="text"
          value={value}
          onChange={(event) => onChange(row.id, event.target.value)}
          {...described}
        />
      )}
      {row.control === "date" && (
        <input
          id={id}
          className={FIELD}
          type="date"
          min="2000-01-01"
          max="2099-12-31"
          value={value}
          onChange={(event) => onChange(row.id, event.target.value)}
          {...described}
        />
      )}
      {row.control === "time" && (
        <select
          id={id}
          className={FIELD}
          value={value}
          onChange={(event) => onChange(row.id, event.target.value)}
          {...described}
        >
          <option value="">Não aplicar</option>
          {reviewTimeChoices(modality).map((time) => (
            <option key={time} value={time}>{time}</option>
          ))}
        </select>
      )}
      {row.control === "number" && (
        <input
          id={id}
          className={FIELD}
          type="number"
          inputMode="numeric"
          min={1}
          max={maxGuest || undefined}
          step={1}
          value={value}
          onChange={(event) => onChange(row.id, event.target.value)}
          {...described}
        />
      )}
      {row.control === "phone" && (
        <input
          id={id}
          className={FIELD}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value}
          onChange={(event) => onChange(row.id, phoneDraft(event.target.value))}
          {...described}
        />
      )}
      {row.control === "category" && (
        <select
          id={id}
          className={FIELD}
          value={value}
          onChange={(event) => onChange(row.id, event.target.value)}
          {...described}
        >
          <option value="">Não aplicar</option>
          {EVENT_CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      )}
      {row.control === "origin" && (
        <select
          id={id}
          className={FIELD}
          value={value}
          onChange={(event) => onChange(row.id, event.target.value)}
          {...described}
        >
          <option value="">Não aplicar</option>
          {PANEL_TRAFFIC_SOURCE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      )}
    </>
  );
}

function shownValue(row: ReviewRow, edits: ReviewEdits): string {
  if (Object.prototype.hasOwnProperty.call(edits, row.id)) return edits[row.id] ?? "";
  return row.draft;
}

function phoneDraft(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length > 11) return digits;
  return formatWhatsapp(raw);
}

function lineStatus(
  row: ReviewRow,
  value: string,
  included: boolean,
  issue?: ReviewIssue,
): { strong: string; rest: string } {
  if (issue) return { strong: "", rest: issue.message };
  if (row.control !== "none" && value.trim() && included) {
    return { strong: row.tone === "pending" ? "Confira antes de aplicar" : "Pronta para aplicar", rest: row.detail };
  }
  if (row.control !== "none" && !value.trim() && row.tone === "apply") {
    return { strong: "", rest: "Não entra no formulário." };
  }
  if (row.control !== "none" && value.trim() && !included) {
    return { strong: "", rest: "Este valor ainda não entra." };
  }
  return { strong: toneLabel(row.tone), rest: row.detail };
}

function toneLabel(tone: ReviewTone): string {
  if (tone === "apply") return "Pronta para aplicar";
  if (tone === "kept") return "Mantida";
  return "Pendente";
}

function focusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => !element.hasAttribute("disabled"));
}
