import { EVENT_CATEGORY_OPTIONS } from "@/lib/event-category";
import { PANEL_TRAFFIC_SOURCE_OPTIONS } from "@/components/proposal/forms/constants";
import { ProposalType } from "@/types/proposal";
import type { PrintSuggestions, FieldSuggestion } from "./suggest-print-fields";

export type Modality = "per-person" | "per-day";

export type ApplyField =
  | "completeClientName"
  | "date"
  | "startDay"
  | "endDay"
  | "startHour"
  | "endHour"
  | "guestNumber"
  | "whatsapp"
  | "eventCategory"
  | "trafficSource";

export type ReviewPatch = Partial<Record<ApplyField, string>>;

export type FormSnapshot = {
  completeClientName?: string;
  date?: string;
  startDay?: string;
  endDay?: string;
  startHour?: string;
  endHour?: string;
  guestNumber?: string;
  whatsapp?: string;
  eventCategory?: string;
  trafficSource?: string;
  type?: string;
  dirty: Partial<Record<ApplyField, boolean>>;
};

export type ReviewTone = "apply" | "pending" | "kept";

export type ReviewControl = "none" | "text" | "date" | "time" | "number" | "phone" | "category" | "origin";

export type ReviewEdits = Partial<Record<ApplyField, string>>;

export type ReviewIssue = {
  id: ApplyField;
  message: string;
};

export type ReviewRow = {
  id: ApplyField;
  label: string;
  suggestion: string;
  detail: string;
  tone: ReviewTone;
  replacesDefault: boolean;
  control: ReviewControl;
  draft: string;
  choices?: { label: string; value: string }[];
};

export type ReviewPlan = {
  modality: Modality;
  rows: ReviewRow[];
  patch: ReviewPatch;
  needsYear: boolean;
};

const KEPT = "Valor digitado mantido.";
const PAIR = "O horário não combina com o outro já definido. Ajuste no formulário.";
const CHECKOUT = "O print trouxe uma data só. Informe o check-out.";
const WINDOW = "Neste formulário o horário fica entre 07:00 e 22:00.";
const OPTIONS = "O horário não está nas opções do formulário.";
const AFTER_22 = "O horário passa das 22:00.";
const YEAR_FIRST = "A data fica de fora até você escolher o ano.";
const BAD_YEAR = "Essa data não existe no ano escolhido.";
const TYPE_STAYS = "A categoria só vale para o tipo Evento. O tipo do orçamento não muda.";

const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  return `${String(hour).padStart(2, "0")}:${minute}`;
});

const REASONS: Record<string, string> = {
  "ano-ausente": YEAR_FIRST,
  "data-invalida": "A data lida não é válida.",
  "datas-conflitantes": "Há mais de uma data. Escolha a desejada após informar o ano, se necessário.",
  "horario-invalido": "O horário lido não é válido.",
  "horarios-conflitantes": "Há mais de um horário. Confira as opções.",
  "depois-das-22h": AFTER_22,
  "possivel-virada-de-dia": "O intervalo pode cruzar a meia-noite. Ajuste no formulário.",
  "quantidade-em-faixa": "A quantidade está em faixa. Informe um número.",
  "quantidades-conflitantes": "Há quantidades diferentes. Confira as opções.",
  "somente-tipo-evento": "A categoria só entra quando o tipo é Evento.",
  "categorias-conflitantes": "Há mais de uma categoria. Confira as opções.",
  "origens-conflitantes": "Há mais de uma origem. Confira as opções.",
  "selecao-manual": "A origem não está na lista. Selecione no formulário.",
  "cabecalho-de-grupo": "Conversa em grupo. Informe o WhatsApp no formulário.",
  "numeros-distintos": "Há mais de um número. Informe o WhatsApp no formulário.",
  "numero-invalido": "O número lido não é válido.",
  "autoria-incerta": "A mensagem tem mais de um autor. Revise este campo.",
};

const LABELS: Record<Modality, Partial<Record<ApplyField, string>>> = {
  "per-person": {
    date: "Data do evento",
    startHour: "Horário de início",
    endHour: "Horário de término",
    guestNumber: "Convidados",
    eventCategory: "Categoria do evento",
    whatsapp: "WhatsApp",
    trafficSource: "Origem",
  },
  "per-day": {
    startDay: "Check-in",
    endDay: "Check-out",
    startHour: "Horário de check-in",
    endHour: "Horário de check-out",
    guestNumber: "Hóspedes",
    eventCategory: "Categoria do evento",
    whatsapp: "WhatsApp",
    trafficSource: "Origem",
  },
};

type Draft = {
  id: ApplyField;
  label: string;
  suggestion: string;
  detail: string;
  tone: ReviewTone;
  replacesDefault: boolean;
  value?: string;
  input?: string;
  choices?: ReviewRow["choices"];
  locked?: boolean;
};

export function yearChoices(fromYear = new Date().getFullYear()): number[] {
  return [fromYear, fromYear + 1, fromYear + 2, fromYear + 3];
}

export function nextFocusIndex(length: number, current: number, shiftKey: boolean): number {
  if (length <= 0) return -1;
  if (current < 0) return shiftKey ? length - 1 : 0;
  if (shiftKey) return current === 0 ? length - 1 : current - 1;
  return current === length - 1 ? 0 : current + 1;
}

export function reviewKeyAction(key: string): "close" | "cycle" | "none" {
  if (key === "Escape") return "close";
  if (key === "Tab") return "cycle";
  return "none";
}

export function reviewPrint(input: {
  modality: Modality;
  suggestions: PrintSuggestions;
  snapshot: FormSnapshot;
  maxGuest?: number | null;
  year?: number;
}): ReviewPlan {
  const { modality, suggestions, snapshot, maxGuest, year } = input;
  const rows: ReviewRow[] = [];
  const patch: ReviewPatch = {};
  commit(rows, patch, nameDraft(suggestions.nome, snapshot));
  const date = dateDraft(modality, suggestions, snapshot, year);
  let needsYear = false;

  if (date) {
    if (date.needsYear) needsYear = true;
    commit(rows, patch, date.draft);
    if (modality === "per-day") commit(rows, patch, checkoutDraft(snapshot));
  }

  const hours = hourDrafts(modality, suggestions, snapshot);
  for (const hour of hours) commit(rows, patch, hour);
  commit(rows, patch, quantityDraft(modality, suggestions, snapshot, maxGuest));
  commit(rows, patch, categoryDraft(modality, suggestions, snapshot));
  commit(rows, patch, whatsappDraft(modality, suggestions, snapshot));
  commit(rows, patch, originDraft(modality, suggestions, snapshot));

  return { modality, rows, patch, needsYear };
}

function commit(rows: ReviewRow[], patch: ReviewPatch, draft: Draft | null) {
  if (!draft) return;
  if (draft.tone === "apply" && draft.value) patch[draft.id] = draft.value;
  const control = reviewControl(draft);
  rows.push({
    id: draft.id,
    label: draft.label,
    suggestion: draft.suggestion,
    detail: draft.detail,
    tone: draft.tone,
    replacesDefault: draft.replacesDefault,
    control,
    ...(draft.choices && { choices: draft.choices }),
    draft: control === "none" ? "" : (draft.input ?? draft.value ?? ""),
  });
}

function reviewControl(draft: Draft): ReviewControl {
  if (draft.tone === "kept" || draft.locked) return "none";
  if (draft.id === "completeClientName") return "text";
  if (draft.id === "date" || draft.id === "startDay" || draft.id === "endDay") return "date";
  if (draft.id === "startHour" || draft.id === "endHour") return "time";
  if (draft.id === "guestNumber") return "number";
  if (draft.id === "whatsapp") return "phone";
  if (draft.id === "eventCategory") return "category";
  return "origin";
}

export function reviewTimeChoices(modality: Modality): string[] {
  if (modality === "per-day") return TIME_OPTIONS.filter((value) => value >= "07:00" && value <= "22:00");
  return TIME_OPTIONS;
}

function nameDraft(field: FieldSuggestion<string> | undefined, snapshot: FormSnapshot): Draft | null {
  if (!field) return null;
  const id = "completeClientName";
  const label = "Nome do cliente";
  const suggestion = field.value ?? field.alternatives?.join(" / ") ?? "";
  if (snapshot.dirty[id]) return kept(id, label, suggestion);
  if (field.status === "pronto" && field.value) return apply(id, label, suggestion, "", field.value);
  return {
    ...pending(id, label, suggestion, field.alternatives ? "Escolha o nome do pedido." : "Confira o nome sugerido."),
    input: field.value,
    choices: field.alternatives?.map((value) => ({ label: value, value })),
  };
}

function dateDraft(
  modality: Modality,
  suggestions: PrintSuggestions,
  snapshot: FormSnapshot,
  year: number | undefined,
): { draft: Draft; needsYear: boolean } | null {
  const field = suggestions.data;
  if (field.status === "ausente" && !field.reason) return null;
  const id: ApplyField = modality === "per-person" ? "date" : "startDay";
  const label = LABELS[modality][id] ?? "Data";
  const suggestion = field.alternatives?.map((option) => formatCivil(option)).join(" / ")
    ?? (field.value ? formatCivil(field.value, year) : "Não encontrada");
  if (snapshot.dirty[id]) return { draft: kept(id, label, suggestion), needsYear: false };
  if (field.alternatives?.length) {
    const choices = field.alternatives.flatMap((option) => {
      const selectedYear = option.year ?? year;
      const value = selectedYear === undefined ? null : civilIso(option.day, option.month, selectedYear);
      return value ? [{ label: formatCivil(option, year), value }] : [];
    });
    return {
      draft: { ...pending(id, label, suggestion, reasonText(field.reason)), choices },
      needsYear: field.alternatives.some((option) => option.year === undefined),
    };
  }
  if (field.status === "pronto" && field.value?.year) {
    const iso = civilIso(field.value.day, field.value.month, field.value.year);
    if (!iso) return { draft: pending(id, label, suggestion, "A data lida não é válida."), needsYear: false };
    return { draft: apply(id, label, suggestion, "", iso), needsYear: false };
  }
  if (field.status === "parcial" && field.value) {
    if (year === undefined) return { draft: pending(id, label, suggestion, YEAR_FIRST), needsYear: true };
    const iso = civilIso(field.value.day, field.value.month, year);
    if (!iso) return { draft: pending(id, label, formatCivil(field.value, year), BAD_YEAR), needsYear: true };
    return { draft: apply(id, label, formatCivil(field.value, year), "", iso), needsYear: true };
  }
  return { draft: pending(id, label, suggestion, reasonText(field.reason)), needsYear: false };
}

function checkoutDraft(snapshot: FormSnapshot): Draft {
  const label = "Check-out";
  if (snapshot.dirty.endDay) return kept("endDay", label, "Não sugerido");
  return pending("endDay", label, "Não sugerido", CHECKOUT);
}

function hourDrafts(modality: Modality, suggestions: PrintSuggestions, snapshot: FormSnapshot): Draft[] {
  let start = hourCandidate("startHour", suggestions.inicio, snapshot, modality);
  let end = hourCandidate("endHour", suggestions.fim, snapshot, modality);
  const currentEnd = snapshot.endHour || "";
  const currentStart = snapshot.startHour || "";

  if (start && end && start.value && end.value && !pairOk(start.value, end.value, modality)) {
    end = block(end, PAIR);
  }
  const endCommitted = end?.tone === "apply" && end.value ? end.value : currentEnd;
  if (start && start.tone === "apply" && start.value && endCommitted && !pairOk(start.value, endCommitted, modality)) {
    start = block(start, PAIR);
  }
  const startCommitted = start?.tone === "apply" && start.value ? start.value : currentStart;
  if (end && end.tone === "apply" && end.value && startCommitted && !pairOk(startCommitted, end.value, modality)) {
    end = block(end, PAIR);
  }
  return [start, end].filter((row): row is Draft => row !== null);
}

function pendingChoices<T>(
  id: ApplyField,
  label: string,
  suggestion: string,
  field: FieldSuggestion<T>,
  labelFor: (value: T) => string = String,
  accepts: (value: T) => boolean = () => true,
): Draft {
  const choices = field.alternatives?.filter(accepts)
    .map((value) => ({ label: labelFor(value), value: String(value) }));
  return {
    ...pending(id, label, field.alternatives?.map(labelFor).join(" / ") ?? suggestion, reasonText(field.reason)),
    ...(choices?.length && { choices }),
  };
}

function hourCandidate(
  id: "startHour" | "endHour",
  field: FieldSuggestion<string>,
  snapshot: FormSnapshot,
  modality: Modality,
): Draft | null {
  if (field.status === "ausente" && !field.reason) return null;
  const label = LABELS[modality][id] ?? "Horário";
  const suggestion = field.value ?? "Não encontrado";
  if (snapshot.dirty[id]) return kept(id, label, suggestion);
  if (field.status !== "pronto" || !field.value) {
    return pendingChoices(id, label, suggestion, field, String, (value) => !hourBlock(value, modality));
  }
  const blocked = hourBlock(field.value, modality);
  if (blocked) return pending(id, label, suggestion, blocked);
  const detail = modality === "per-person" && field.reason === "depois-das-22h" ? AFTER_22 : "";
  return apply(id, label, suggestion, detail, field.value);
}

function quantityDraft(
  modality: Modality,
  suggestions: PrintSuggestions,
  snapshot: FormSnapshot,
  maxGuest: number | null | undefined,
): Draft | null {
  const field = suggestions.quantidade;
  if (field.status === "ausente" && !field.reason) return null;
  const id: ApplyField = "guestNumber";
  const label = LABELS[modality][id] ?? "Quantidade";
  const suggestion = field.value === undefined ? "Não encontrada" : String(field.value);
  if (snapshot.dirty.guestNumber) return kept(id, label, suggestion);
  if (field.status !== "pronto" || field.value === undefined) {
    return pendingChoices(id, label, suggestion, field, String, (value) => !maxGuest || value <= maxGuest);
  }
  if (maxGuest && field.value > maxGuest) {
    return pending(id, label, suggestion, `A capacidade deste espaço é ${maxGuest}.`);
  }
  return apply(id, label, suggestion, "", String(field.value));
}

function categoryDraft(modality: Modality, suggestions: PrintSuggestions, snapshot: FormSnapshot): Draft | null {
  const field = suggestions.categoria;
  if (field.status === "ausente" && !field.reason) return null;
  const id: ApplyField = "eventCategory";
  const label = LABELS[modality][id] ?? "Categoria";
  const suggestion = optionLabel(EVENT_CATEGORY_OPTIONS, field.value) || "Não encontrada";
  if (snapshot.dirty.eventCategory) return kept(id, label, suggestion);
  if (snapshot.type !== ProposalType.EVENT) return { ...pending(id, label, suggestion, TYPE_STAYS), locked: true };
  if (field.status !== "pronto" || !field.value) {
    return pendingChoices(id, label, suggestion, field, (value) => optionLabel(EVENT_CATEGORY_OPTIONS, value));
  }
  return apply(id, label, suggestion, "", field.value);
}

function whatsappDraft(modality: Modality, suggestions: PrintSuggestions, snapshot: FormSnapshot): Draft | null {
  const field = suggestions.whatsapp;
  if (field.status === "ausente" && !field.reason) return null;
  const id: ApplyField = "whatsapp";
  const label = LABELS[modality][id] ?? "WhatsApp";
  const suggestion = field.value ?? "Não encontrado";
  if (snapshot.dirty.whatsapp) return kept(id, label, suggestion);
  const phone = field.status === "pronto" && field.value ? phoneInputValue(field.value) : null;
  if (!phone) return pending(id, label, suggestion, reasonText(field.reason) || "O número lido não é válido.");
  return apply(id, label, suggestion, "", phone, field.value);
}

function originDraft(modality: Modality, suggestions: PrintSuggestions, snapshot: FormSnapshot): Draft | null {
  const field = suggestions.origem;
  if (field.status === "ausente" && !field.reason) return null;
  const id: ApplyField = "trafficSource";
  const label = LABELS[modality][id] ?? "Origem";
  const suggestion = optionLabel(PANEL_TRAFFIC_SOURCE_OPTIONS, field.value) || "Não encontrada";
  if (snapshot.dirty.trafficSource) return kept(id, label, suggestion);
  if (field.status !== "pronto" || !field.value) {
    return pendingChoices(id, label, suggestion, field, (value) => optionLabel(PANEL_TRAFFIC_SOURCE_OPTIONS, value));
  }
  const current = snapshot.trafficSource;
  const replacesDefault = Boolean(current && current !== field.value);
  const detail = replacesDefault ? `Substitui o padrão ${optionLabel(PANEL_TRAFFIC_SOURCE_OPTIONS, current)}.` : "";
  return { ...apply(id, label, suggestion, detail, field.value), replacesDefault };
}

function hourBlock(value: string, modality: Modality): string | null {
  if (!TIME_OPTIONS.includes(value)) return OPTIONS;
  if (modality === "per-day" && (value < "07:00" || value > "22:00")) return WINDOW;
  return null;
}

function pairOk(start: string, end: string, modality: Modality): boolean {
  if (modality === "per-day") return start <= end;
  return minutes(end) > minutes(start);
}

function block(draft: Draft, detail: string): Draft {
  return { ...draft, tone: "pending", detail, value: undefined };
}

function kept(id: ApplyField, label: string, suggestion: string): Draft {
  return { id, label, suggestion, detail: KEPT, tone: "kept", replacesDefault: false };
}

function pending(id: ApplyField, label: string, suggestion: string, detail: string): Draft {
  return { id, label, suggestion, detail, tone: "pending", replacesDefault: false };
}

function apply(id: ApplyField, label: string, suggestion: string, detail: string, value: string, input?: string): Draft {
  return { id, label, suggestion, detail, tone: "apply", replacesDefault: false, value, input };
}

function reasonText(reason?: string): string {
  if (!reason) return "Revise este campo no formulário.";
  return REASONS[reason] ?? "Revise este campo no formulário.";
}

function optionLabel(options: { value: string; label: string }[], value?: string): string {
  if (!value) return "";
  return options.find((option) => option.value === value)?.label ?? value;
}

function formatCivil(date: { day: number; month: number; year?: number }, year?: number): string {
  const day = String(date.day).padStart(2, "0");
  const month = String(date.month).padStart(2, "0");
  const chosen = date.year ?? year;
  return chosen ? `${day}/${month}/${chosen}` : `${day}/${month}`;
}

function civilIso(day: number, month: number, year: number): string | null {
  if (!isCivilDay(day, month, year)) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isCivilDay(day: number, month: number, year: number): boolean {
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const last = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= last;
}

function minutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function phoneInputValue(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13 || digits.startsWith("0")) return null;
  if (/^(\d)\1{7,}$/.test(digits)) return null;
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  if (digits.length > 11) return null;
  return `55${digits}`;
}

const END_AFTER = "O horário de fim deve ser posterior ao horário de início.";
const END_NOT_BEFORE = "O horário de início não pode ser maior que o de término.";

export function editedReviewPatch(input: {
  plan: ReviewPlan;
  edits?: ReviewEdits;
  snapshot: FormSnapshot;
  maxGuest?: number | null;
}): { patch: ReviewPatch; issues: ReviewIssue[] } {
  const { plan, snapshot, maxGuest } = input;
  const edits = input.edits ?? {};
  const patch: ReviewPatch = {};
  const issues: ReviewIssue[] = [];
  let start: string | undefined;
  let end: string | undefined;

  for (const row of plan.rows) {
    if (row.control === "none" || row.control === "time") continue;
    const raw = rawEdit(row, edits);
    if (!raw) continue;
    const accepted = acceptEdit(row, raw, snapshot, maxGuest);
    if ("message" in accepted) issues.push({ id: row.id, message: accepted.message });
    else patch[row.id] = accepted.value;
  }

  for (const id of ["startHour", "endHour"] as const) {
    const row = plan.rows.find((item) => item.id === id);
    if (!row || row.control === "none") continue;
    const raw = rawEdit(row, edits);
    if (!raw) continue;
    const blocked = hourBlock(raw, plan.modality);
    if (blocked) {
      issues.push({ id, message: blocked });
      continue;
    }
    if (id === "startHour") start = raw;
    else end = raw;
  }

  const pairMessage = plan.modality === "per-day" ? END_NOT_BEFORE : END_AFTER;
  if (start && end && !pairOk(start, end, plan.modality)) {
    issues.push({ id: "endHour", message: pairMessage });
    end = undefined;
  }
  const endCommitted = end ?? snapshot.endHour ?? "";
  if (start && endCommitted && !pairOk(start, endCommitted, plan.modality)) {
    issues.push({ id: "startHour", message: pairMessage });
    start = undefined;
  }
  const startCommitted = start ?? snapshot.startHour ?? "";
  if (end && startCommitted && !pairOk(startCommitted, end, plan.modality)) {
    issues.push({ id: "endHour", message: pairMessage });
    end = undefined;
  }
  if (start) patch.startHour = start;
  if (end) patch.endHour = end;

  return { patch, issues };
}

function rawEdit(row: ReviewRow, edits: ReviewEdits): string {
  if (Object.prototype.hasOwnProperty.call(edits, row.id)) return (edits[row.id] ?? "").trim();
  return row.draft.trim();
}

function acceptEdit(
  row: ReviewRow,
  raw: string,
  snapshot: FormSnapshot,
  maxGuest: number | null | undefined,
): { value: string } | { message: string } {
  if (row.control === "text") return { value: raw };
  if (row.control === "date") return acceptDate(raw);
  if (row.control === "number") return acceptGuest(raw, maxGuest);
  if (row.control === "phone") {
    const phone = phoneInputValue(raw);
    return phone ? { value: phone } : { message: "O número não é válido." };
  }
  if (row.control === "category") {
    if (snapshot.type !== ProposalType.EVENT) return { message: TYPE_STAYS };
    if (!EVENT_CATEGORY_OPTIONS.some((option) => option.value === raw)) return { message: "Escolha uma categoria da lista." };
    return { value: raw };
  }
  if (!PANEL_TRAFFIC_SOURCE_OPTIONS.some((option) => option.value === raw)) return { message: "Escolha uma origem da lista." };
  return { value: raw };
}

function acceptDate(raw: string): { value: string } | { message: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return { message: "Essa data não existe." };
  const iso = civilIso(Number(match[3]), Number(match[2]), Number(match[1]));
  return iso ? { value: iso } : { message: "Essa data não existe." };
}

function acceptGuest(raw: string, maxGuest: number | null | undefined): { value: string } | { message: string } {
  if (!/^\d+$/.test(raw) || Number(raw) < 1) return { message: "Informe um número inteiro." };
  const count = Number(raw);
  if (maxGuest && count > maxGuest) return { message: `A capacidade deste espaço é ${maxGuest}.` };
  return { value: String(count) };
}
