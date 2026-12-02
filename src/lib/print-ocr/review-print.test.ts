import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EventCategory, ProposalType, TrafficSource } from "@/types/proposal";
import { buildQuoteInput } from "@/lib/proposal-quote-input";
import {
  editedReviewPatch,
  nextFocusIndex,
  reviewKeyAction,
  reviewPrint,
  reviewTimeChoices,
  type FormSnapshot,
} from "./review-print";
import type { PrintSuggestions } from "./suggest-print-fields";

const ready = (overrides: Partial<PrintSuggestions> = {}): PrintSuggestions => ({
  data: { status: "pronto", value: { day: 16, month: 12, year: 2026 } },
  inicio: { status: "pronto", value: "18:00" },
  fim: { status: "pronto", value: "22:00" },
  quantidade: { status: "pronto", value: 40 },
  categoria: { status: "pronto", value: EventCategory.BIRTHDAY, reason: "somente-tipo-evento" },
  whatsapp: { status: "pronto", value: "(11) 98888-7766" },
  origem: { status: "pronto", value: TrafficSource.INSTAGRAM },
  ...overrides,
});

const blank = (): FormSnapshot => ({
  type: ProposalType.EVENT,
  trafficSource: TrafficSource.OTHER,
  dirty: {},
});

describe("revisão no modal", () => {
  it.each(["per-day", "per-person"] as const)("aplica nome e outros campos enquanto a data aguarda escolha em %s", (modality) => {
    const snapshot = blank();
    const suggestions = ready({
      nome: { status: "ambiguo", value: "Maíra", reason: "nome-inferido" },
      data: { status: "ambiguo", reason: "datas-conflitantes", alternatives: [{ day: 28, month: 2 }, { day: 7, month: 3 }] },
    });
    const id = modality === "per-day" ? "startDay" : "date";
    const pending = reviewPrint({ modality, suggestions, snapshot });
    expect(pending.needsYear).toBe(true);
    expect(editedReviewPatch({ plan: pending, snapshot }).patch).toMatchObject({ completeClientName: "Maíra", guestNumber: "40" });
    expect(editedReviewPatch({ plan: pending, snapshot }).patch[id]).toBeUndefined();
    const plan = reviewPrint({ modality, suggestions, snapshot, year: 2027 });
    expect(plan.rows.find((row) => row.id === id)?.choices?.map((choice) => choice.value))
      .toEqual(["2027-02-28", "2027-03-07"]);
    const result = editedReviewPatch({ plan, snapshot, edits: { [id]: "2027-03-07", completeClientName: "Maíra Silva" } });
    expect(result).toMatchObject({ issues: [], patch: { [id]: "2027-03-07", completeClientName: "Maíra Silva" } });
    const dirty = { ...snapshot, completeClientName: "Nome digitado", dirty: { completeClientName: true } };
    expect(reviewPrint({ modality, suggestions, snapshot: dirty }).rows[0].tone).toBe("kept");
  });

  it("prepara as duas modalidades e guarda a data em wall-clock", () => {
    const person = reviewPrint({ modality: "per-person", suggestions: ready(), snapshot: blank() });
    const day = reviewPrint({ modality: "per-day", suggestions: ready(), snapshot: blank() });

    expect(person.rows.map((row) => row.label)).toContain("Convidados");
    expect(person.rows.map((row) => row.label)).toContain("Data do evento");
    expect(day.rows.map((row) => row.label)).toContain("Hóspedes");
    expect(day.rows.map((row) => row.label)).toContain("Check-out");
    expect(person.patch).toMatchObject({
      date: "2026-12-16",
      startHour: "18:00",
      endHour: "22:00",
      guestNumber: "40",
      eventCategory: EventCategory.BIRTHDAY,
      whatsapp: "5511988887766",
      trafficSource: TrafficSource.INSTAGRAM,
    });
    expect(day.patch.startDay).toBe("2026-12-16");
    expect(day.patch.endDay).toBeUndefined();
    expect(day.patch.date).toBeUndefined();
    expect(person.rows.find((row) => row.id === "trafficSource")?.replacesDefault).toBe(true);
  });

  it("mantém o valor que o operador já digitou", () => {
    const snapshot = blank();
    snapshot.guestNumber = "12";
    snapshot.dirty = { guestNumber: true };
    const plan = reviewPrint({ modality: "per-person", suggestions: ready(), snapshot });
    expect(plan.patch.guestNumber).toBeUndefined();
    expect(plan.rows.find((row) => row.id === "guestNumber")).toMatchObject({
      tone: "kept",
      detail: "Valor digitado mantido.",
    });
  });

  it("grava o valor corrigido no modal e ignora o que ficou inválido ou já digitado", () => {
    const plan = reviewPrint({ modality: "per-person", suggestions: ready(), snapshot: blank() });
    expect(editedReviewPatch({ plan, snapshot: blank() })).toEqual({ patch: plan.patch, issues: [] });

    const corrected = editedReviewPatch({
      plan,
      snapshot: blank(),
      edits: { date: "2027-01-02", endHour: "12:00", whatsapp: "111", guestNumber: "" },
    });
    expect(corrected.patch.date).toBe("2027-01-02");
    expect(corrected.patch.endHour).toBeUndefined();
    expect(corrected.patch.whatsapp).toBeUndefined();
    expect(corrected.patch.guestNumber).toBeUndefined();
    expect(corrected.patch.startHour).toBe("18:00");
    expect(corrected.issues.map((issue) => issue.id)).toEqual(["whatsapp", "endHour"]);

    const invalidDate = editedReviewPatch({ plan, snapshot: blank(), edits: { date: "2026-02-31" } });
    expect(invalidDate.patch.date).toBeUndefined();
    expect(invalidDate.issues.map((issue) => issue.id)).toContain("date");

    const kept = blank();
    kept.guestNumber = "12";
    kept.dirty = { guestNumber: true };
    const keptPlan = reviewPrint({ modality: "per-person", suggestions: ready(), snapshot: kept });
    const keptEdit = editedReviewPatch({ plan: keptPlan, snapshot: kept, edits: { guestNumber: "99" } });
    expect(keptEdit.patch.guestNumber).toBeUndefined();
    expect(keptEdit.issues).toEqual([]);
  });

  it("deixa resolver no modal o que veio pendente", () => {
    const pendingCategory = reviewPrint({
      modality: "per-person",
      suggestions: ready({ categoria: { status: "ambiguo", reason: "categorias-conflitantes" } }),
      snapshot: blank(),
    });
    expect(pendingCategory.rows.find((row) => row.id === "eventCategory")?.control).toBe("category");
    const chosen = editedReviewPatch({
      plan: pendingCategory,
      snapshot: blank(),
      edits: { eventCategory: EventCategory.WEDDING },
    });
    expect(chosen.patch.eventCategory).toBe(EventCategory.WEDDING);
    expect(chosen.issues).toEqual([]);

    const day = reviewPrint({ modality: "per-day", suggestions: ready(), snapshot: blank() });
    const checkout = editedReviewPatch({
      plan: day,
      snapshot: blank(),
      edits: { endDay: "2026-12-18" },
    });
    expect(checkout.patch.endDay).toBe("2026-12-18");
    expect(checkout.patch.startDay).toBe("2026-12-16");

    const over = reviewPrint({ modality: "per-person", suggestions: ready(), snapshot: blank(), maxGuest: 30 });
    expect(over.rows.find((row) => row.id === "guestNumber")?.control).toBe("number");
    const fitted = editedReviewPatch({
      plan: over,
      snapshot: blank(),
      maxGuest: 30,
      edits: { guestNumber: "20" },
    });
    expect(fitted.patch.guestNumber).toBe("20");
    const stillOver = editedReviewPatch({
      plan: over,
      snapshot: blank(),
      maxGuest: 30,
      edits: { guestNumber: "40" },
    });
    expect(stillOver.patch.guestNumber).toBeUndefined();
    expect(stillOver.issues[0]?.message).toContain("30");

    expect(reviewTimeChoices("per-day")).not.toContain("23:00");
    expect(reviewTimeChoices("per-day")).toContain("22:00");
    const late = reviewPrint({
      modality: "per-day",
      suggestions: ready({ fim: { status: "pronto", value: "23:00", reason: "depois-das-22h" } }),
      snapshot: blank(),
    });
    const rejected = editedReviewPatch({ plan: late, snapshot: blank(), edits: { endHour: "23:00" } });
    expect(rejected.patch.endHour).toBeUndefined();
    expect(rejected.issues.some((issue) => issue.id === "endHour")).toBe(true);
  });

  it("prende o foco no ciclo do teclado e fecha com Esc", () => {
    expect(nextFocusIndex(3, 2, false)).toBe(0);
    expect(nextFocusIndex(3, 0, true)).toBe(2);
    expect(nextFocusIndex(3, -1, false)).toBe(0);
    expect(nextFocusIndex(3, -1, true)).toBe(2);
    expect(reviewKeyAction("Escape")).toBe("close");
    expect(reviewKeyAction("Tab")).toBe("cycle");
    expect(reviewKeyAction("Enter")).toBe("none");
  });
});

describe("contratos da aplicação", () => {
  it("só aplica a data sem ano depois da escolha do ano", () => {
    const suggestions = ready({
      data: { status: "parcial", value: { day: 16, month: 12 }, reason: "ano-ausente" },
    });
    const waiting = reviewPrint({ modality: "per-person", suggestions, snapshot: blank() });
    expect(waiting.needsYear).toBe(true);
    expect(waiting.patch.date).toBeUndefined();
    expect(waiting.rows.find((row) => row.id === "date")?.tone).toBe("pending");

    const chosen = reviewPrint({ modality: "per-person", suggestions, snapshot: blank(), year: 2026 });
    expect(chosen.patch.date).toBe("2026-12-16");

    const leap = ready({
      data: { status: "parcial", value: { day: 29, month: 2 }, reason: "ano-ausente" },
    });
    const invalid = reviewPrint({ modality: "per-day", suggestions: leap, snapshot: blank(), year: 2026 });
    expect(invalid.patch.startDay).toBeUndefined();
    const valid = reviewPrint({ modality: "per-day", suggestions: leap, snapshot: blank(), year: 2024 });
    expect(valid.patch.startDay).toBe("2024-02-29");
  });

  it("segura 23:00 na diária e aceita no evento por pessoa", () => {
    const suggestions = ready({
      fim: { status: "pronto", value: "23:00", reason: "depois-das-22h" },
    });
    const person = reviewPrint({ modality: "per-person", suggestions, snapshot: blank() });
    expect(person.patch).toMatchObject({ startHour: "18:00", endHour: "23:00" });
    expect(person.rows.find((row) => row.id === "endHour")?.detail).toContain("22:00");

    const day = reviewPrint({ modality: "per-day", suggestions, snapshot: blank() });
    expect(day.patch.endHour).toBeUndefined();
    expect(day.patch.startHour).toBe("18:00");
    expect(day.rows.find((row) => row.id === "endHour")?.tone).toBe("pending");

    const occupied = blank();
    occupied.endHour = "12:00";
    const blocked = reviewPrint({ modality: "per-day", suggestions, snapshot: occupied });
    expect(blocked.patch.startHour).toBeUndefined();
    expect(blocked.patch.endHour).toBeUndefined();
  });

  it("não troca o tipo e só grava categoria em Evento", () => {
    const event = reviewPrint({ modality: "per-person", suggestions: ready(), snapshot: blank() });
    expect(event.patch.eventCategory).toBe(EventCategory.BIRTHDAY);

    const other = blank();
    other.type = ProposalType.OTHER;
    const skipped = reviewPrint({ modality: "per-day", suggestions: ready(), snapshot: other });
    expect(skipped.patch.eventCategory).toBeUndefined();
    expect(skipped.rows.find((row) => row.id === "eventCategory")?.detail).toContain("não muda");
  });

  it("não aplica quantidade acima da capacidade", () => {
    const over = reviewPrint({
      modality: "per-person",
      suggestions: ready(),
      snapshot: blank(),
      maxGuest: 30,
    });
    expect(over.patch.guestNumber).toBeUndefined();
    expect(over.rows.find((row) => row.id === "guestNumber")?.detail).toContain("30");

    const fits = reviewPrint({
      modality: "per-day",
      suggestions: ready(),
      snapshot: blank(),
      maxGuest: 50,
    });
    expect(fits.patch.guestNumber).toBe("40");
  });

  it("alimenta a estimativa existente sem imagem nem texto do print", () => {
    const plan = reviewPrint({ modality: "per-person", suggestions: ready(), snapshot: blank() });
    const input = buildQuoteInput({
      venueId: "venue-1",
      date: plan.patch.date,
      startHour: plan.patch.startHour,
      endHour: plan.patch.endHour,
      guestNumber: plan.patch.guestNumber,
      type: ProposalType.EVENT,
      services: [],
      selectedServiceIds: [],
      serviceHoursInput: {},
    });
    expect(input).toMatchObject({
      venueId: "venue-1",
      date: "2026-12-16",
      startHour: "18:00",
      endHour: "22:00",
      guestNumber: 40,
      type: ProposalType.EVENT,
    });
    expect(input && "page" in input).toBe(false);
    expect(JSON.stringify(input)).not.toMatch(/print|imagem|whatsapp|98888/i);
  });

  it("não cria outro POST além do submit de cada formulário", () => {
    const person = readFileSync(new URL("../../components/proposal/forms/PerPersonProposalForm.tsx", import.meta.url), "utf8");
    const day = readFileSync(new URL("../../components/proposal/forms/PerDayProposalForm.tsx", import.meta.url), "utf8");
    const importer = readFileSync(new URL("../../components/proposal/PrintImport.tsx", import.meta.url), "utf8");
    expect(person.match(/createProposalPerPerson/g)).toHaveLength(2);
    expect(day.match(/createProposalPerDay/g)).toHaveLength(2);
    expect(person).not.toMatch(/createProposalPerDay/);
    expect(day).not.toMatch(/createProposalPerPerson/);
    expect(importer).not.toMatch(/createProposal|axios|fetch\(|FormData|console\.(log|debug|info|warn|error)/);
  });
});
