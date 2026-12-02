import { readFileSync, readdirSync } from "node:fs";
import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EventCategory, ProposalType, TrafficSource } from "@/types/proposal";
import { reviewPrint, type FormSnapshot } from "@/lib/print-ocr/review-print";
import type { PrintSuggestions } from "@/lib/print-ocr/suggest-print-fields";
import { PrintReviewView } from "./PrintReview";

const suggestions: PrintSuggestions = {
  data: { status: "pronto", value: { day: 16, month: 12, year: 2026 } },
  inicio: { status: "pronto", value: "18:00" },
  fim: { status: "pronto", value: "22:00" },
  quantidade: { status: "pronto", value: 40 },
  categoria: { status: "pronto", value: EventCategory.BIRTHDAY, reason: "somente-tipo-evento" },
  whatsapp: { status: "pronto", value: "(11) 98888-7766" },
  origem: { status: "pronto", value: TrafficSource.INSTAGRAM },
};

const snapshot: FormSnapshot = {
  type: ProposalType.EVENT,
  trafficSource: TrafficSource.OTHER,
  dirty: { guestNumber: true },
  guestNumber: "8",
};

describe("painel de revisão", () => {
  it("mostra as duas modalidades com foco anunciado e ações de teclado", () => {
    const person = render(reviewPrint({ modality: "per-person", suggestions, snapshot }));
    const day = render(reviewPrint({ modality: "per-day", suggestions, snapshot }));

    for (const html of [person, day]) {
      expect(html).toContain('role="dialog"');
      expect(html).toContain('aria-modal="true"');
      expect(html).toContain("Aplicar sugestões");
      expect(html).toContain("Cancelar");
      expect(html).toContain('type="button"');
      expect(html).toContain("Mantida");
      expect(html).toContain("Valor digitado mantido.");
      expect(html).not.toMatch(/tabindex="[1-9]/);
    }
    expect(person).toContain("Convidados");
    expect(person).toContain("Data do evento");
    expect(person).not.toContain('id="print-review-guestNumber"');
    expect(day).toContain("Hóspedes");
    expect(day).toContain("Check-out");
    expect(day).toContain('id="print-review-endDay"');
    expect(day).toContain("Pendente");
  });

  it("abre a data, o horário e o WhatsApp para correção", () => {
    const open = { ...snapshot, dirty: {} };
    const html = render(reviewPrint({ modality: "per-person", suggestions, snapshot: open }), open);
    expect(html).toContain('id="print-review-date"');
    expect(html).toContain('type="date"');
    expect(html).toContain('value="2026-12-16"');
    expect(html).toContain('id="print-review-startHour"');
    expect(html).toContain('id="print-review-whatsapp"');
    expect(html).toContain('type="tel"');
    expect(html).toContain("Aniversário");
    expect(html).toContain("Não aplicar");
  });

  it("renderiza nome editável e opções de data com indicação de revisão", () => {
    const form = { ...snapshot, dirty: {} };
    const plan = reviewPrint({
      modality: "per-person",
      snapshot: form,
      year: 2027,
      suggestions: {
        ...suggestions,
        nome: { status: "ambiguo", value: "Maíra", reason: "nome-inferido" },
        data: { status: "ambiguo", reason: "datas-conflitantes", alternatives: [{ day: 28, month: 2 }, { day: 7, month: 3 }] },
      },
    });
    const html = render(plan, form);
    expect(html).toContain('for="print-review-completeClientName"');
    expect(html).toContain('value="Maíra"');
    expect(html).toContain("Confira antes de aplicar");
    expect(html).toContain('aria-label="Data do evento — opções do print"');
    expect(html).toContain('value="2027-02-28"');
    expect(html).toContain('value="2027-03-07"');
  });

  it("pede o ano quando a data veio incompleta", () => {
    const plan = reviewPrint({
      modality: "per-person",
      suggestions: {
        ...suggestions,
        data: { status: "parcial", value: { day: 16, month: 12 }, reason: "ano-ausente" },
      },
      snapshot: { ...snapshot, dirty: {} },
    });
    const html = render(plan);
    expect(html).toContain("Ano da data");
    expect(html).toContain('for="print-review-year"');
    expect(plan.patch.date).toBeUndefined();
  });

  it("entra nos dois formulários do modal e não envia o print", () => {
    const person = readFileSync(new URL("./forms/PerPersonProposalForm.tsx", import.meta.url), "utf8");
    const day = readFileSync(new URL("./forms/PerDayProposalForm.tsx", import.meta.url), "utf8");
    expect(person).toContain('modality="per-person"');
    expect(day).toContain('modality="per-day"');

    const files = [
      new URL("./PrintImport.tsx", import.meta.url),
      new URL("./PrintReview.tsx", import.meta.url),
      new URL("../../lib/print-ocr/review-print.ts", import.meta.url),
      ...readdirSync(new URL("../../lib/print-ocr/", import.meta.url))
        .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
        .map((name) => new URL(`../../lib/print-ocr/${name}`, import.meta.url)),
    ];
    const source = files.map((file) => readFileSync(file, "utf8")).join("\n");
    expect(source).not.toMatch(/axios|XMLHttpRequest|FormData|console\.(log|debug|info|warn|error)|fetch\(/);
  });
});

function render(plan: ReturnType<typeof reviewPrint>, form: FormSnapshot = snapshot) {
  return renderToStaticMarkup(
    <PrintReviewView
      plan={plan}
      snapshot={form}
      years={[2026, 2027, 2028, 2029]}
      onYear={() => undefined}
      onApply={() => undefined}
      onCancel={() => undefined}
      returnFocusRef={createRef()}
    />,
  );
}
