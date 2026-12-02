import { EventCategory, TrafficSource } from "@/types/proposal";
import { formatWhatsapp } from "@/lib/whatsapp-mask";
import type { OcrBlock, OcrPage } from "./ocr-types";

export type SuggestionStatus = "pronto" | "parcial" | "ambiguo" | "ausente";

export type FieldSuggestion<T> = {
  status: SuggestionStatus;
  value?: T;
  alternatives?: T[];
  reason?: string;
};

export type CivilDate = {
  day: number;
  month: number;
  year?: number;
};

export type PrintSuggestions = {
  nome?: FieldSuggestion<string>;
  data: FieldSuggestion<CivilDate>;
  inicio: FieldSuggestion<string>;
  fim: FieldSuggestion<string>;
  quantidade: FieldSuggestion<number>;
  categoria: FieldSuggestion<EventCategory>;
  whatsapp: FieldSuggestion<string>;
  origem: FieldSuggestion<TrafficSource>;
};

const PHONE = /(?:\+\s*55\s*)?\(?\d{2}\)?\s*\d{4,5}[-\s.]?\d{4}/g;

const CATEGORIES: Array<[EventCategory, RegExp]> = [
  [EventCategory.CORPORATE, /\b(confraternizacao|empresas?|empresarial|corporativ\w*)\b/],
  [EventCategory.BIRTHDAY, /\baniversario\b/],
  [EventCategory.BACHELOR_PARTY, /\bdespedida\b/],
  [EventCategory.WEDDING, /\bcasamento\b/],
  [EventCategory.COFFEE_BREAK, /\bcoffee\s*break\b|\bcoffeebreak\b/],
];

const ORIGINS: Array<[TrafficSource, RegExp]> = [
  [TrafficSource.AIRBNB, /\bairbnb\b/],
  [TrafficSource.INSTAGRAM, /\binstagram\b|\binsta\b/],
  [TrafficSource.TIKTOK, /\btik\s*tok\b/],
  [TrafficSource.FACEBOOK, /\bfacebook\b/],
  [TrafficSource.GOOGLE, /\bgoogle\b/],
  [TrafficSource.FRIEND, /\b(indicacao|indicou)\b|\b(pelo|pela|um|uma)\s+(amigo|amiga)\b|^(amigo|amiga)$/],
];

const UNKNOWN_CHANNEL = /\b(youtube|linkedin|twitter|site|panfleto|radio)\b/;

const QUESTION_MARKERS = [
  "para montar",
  "me envie",
  "me informe",
  "nos envie",
  "como nos conheceu",
  "como voce conheceu",
  "por onde nos conheceu",
  "por onde voce conheceu",
  "canal pelo qual",
];

const MONTHS = [
  "janeiro",
  "fevereiro",
  "marco",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

const STEM =
  /^(data( do evento)?|horario( de (inicio|termino|fim))?|quantidade( de pessoas)?|numero de (pessoas|convidados)|tipo( de evento)?|categoria|como (nos|voce) conheceu.*|por onde (nos|voce) conheceu.*|canal pelo qual.*)\??$/;

const OPTION = /^(instagram|google|facebook|tiktok|airbnb|indicacao|amigo|amiga|outro|site|whatsapp)$/;

const DATE_NUM = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/g;
const DATE_WORD = new RegExp(
  `\\b(\\d{1,2})\\s+de\\s+(${MONTHS.join("|")})(?:\\s+de\\s+(\\d{4}))?\\b`,
  "g",
);
const NOT_QUANTITY = String.raw`(?!\s*\d{1,4}\s*(?:pessoas|convidados|pax)\b)`;
const TIME_RANGE = new RegExp(
  String.raw`\b(?:das\s+)?(\d{1,2})(?:\s*:\s*(\d{2})|\s*h(?:${NOT_QUANTITY}\s*(\d{2}))?)\s*(?:as|ate|a)\s*(\d{1,2})(?:\s*:\s*(\d{2})|\s*h(?:${NOT_QUANTITY}\s*(\d{2}))?)`,
  "g",
);
const QTY_RANGE =
  /\b(?:entre\s+)?(\d{1,4})\s+(?:a|ate|e)\s+(\d{1,4})(?:\s+(pessoas|convidados|pax)\b)?/g;
const QTY_ONE =
  /\b(\d{1,4})\s*(?:pessoas|convidados|pax)\b|\b(?:somos|seremos|quantidade|qtd)\s*:?\s*(\d{1,4})\b/g;

const SPEAKER_LABELS = new Set([
  "data",
  "horario",
  "hora",
  "quantidade",
  "pessoas",
  "tipo",
  "categoria",
  "nome",
  "whatsapp",
  "origem",
  "obs",
  "exemplo",
]);

export function suggestPrintFields(page: OcrPage): PrintSuggestions {
  const blocks = page.blocks.filter((block) => block.text.trim());
  const header = blocks.filter((block) => isHeader(block, page));
  const body = blocks.filter((block) => !header.includes(block));
  const group = header.some((block) => /\bparticipantes\b|\bgrupo\b/.test(fold(block.text)));
  const question = new Set(body.filter((block) => isQuestionBlock(block.text)));
  const speakers = new Set<string>();
  const pending: string[] = [];
  const labeled: LabeledLine[] = [];

  const freeLines: Array<{ text: string; block: OcrBlock }> = [];
  let categoryLine: { label: LabeledLine; block: OcrBlock } | undefined;
  let continuation: { field: LabeledField; block: OcrBlock } | undefined;
  for (const block of body) {
    if (question.has(block) || isLinkOnly(block.text)) {
      continuation = undefined;
      categoryLine = undefined;
      continue;
    }
    for (const line of block.text.split(/\n/)) {
      const previous = continuation;
      continuation = undefined;
      const raw = stripLabelMarker(line);
      const source = fold(raw);
      const priorCategory = categoryLine;
      categoryLine = undefined;
      const name = speakerName(source);
      if (name) speakers.add(name);
      const peeled = peelLabeled(raw);
      if (peeled) {
        labeled.push(peeled);
        if (peeled.field === "categoria" && isEmpty(collectCategory(peeled.value))) {
          categoryLine = { label: peeled, block };
        }
        continue;
      }
      const bare = bareLabel(source);
      if (bare) {
        if ((bare !== "origem" && bare !== "nome") || source.endsWith(":")) continuation = { field: bare, block };
        continue;
      }
      if (priorCategory && isContinuation(priorCategory.block, block) && /^empresas?$/.test(source)) {
        priorCategory.label.value += " " + source;
        continue;
      }
      if (previous && isContinuation(previous.block, block)
        && (isFieldValue(previous.field, source)
          || (previous.field === "origem" && OPTION.test(source)))) {
        labeled.push({ field: previous.field, value: previous.field === "nome" ? raw : source });
        continue;
      }
      if (isStamp(line) || isIgnoredLine(line)) continue;
      pending.push(line);
      freeLines.push({ text: raw, block });
    }
  }

  const lines = pending.filter((line, index) => !isMenuCluster(pending, index));

  const answer = lines.join("\n");
  const free = parseAnswer(answer);
  const fromLines = suggestionsFromLabeled(labeled);
  const suggestions: PrintSuggestions = {
    data: mergeDate(fromLines.data, free.data),
    inicio: mergeClock(fromLines.inicio, free.inicio),
    fim: mergeClock(fromLines.fim, free.fim),
    quantidade: mergeQuantity(fromLines.quantidade, free.quantidade),
    categoria: mergeChoice(fromLines.categoria, collectCategory(answer), "categorias-conflitantes"),
    origem: mergeChoice(fromLines.origem, collectOrigin(answer), "origens-conflitantes"),
    whatsapp: group
      ? { status: "ausente", reason: "cabecalho-de-grupo" }
      : collectWhatsapp(header.map((block) => block.text).join("\n")),
  };
  const name = suggestName(labeled, freeLines);
  if (name) suggestions.nome = name;
  if (group || speakers.size >= 2) return downgrade(suggestions);
  return suggestions;
}

function suggestName(
  labeled: LabeledLine[],
  lines: Array<{ text: string; block: OcrBlock }>,
): FieldSuggestion<string> | undefined {
  const explicit = labeled.filter((line) => line.field === "nome").map((line) => line.value);
  const inferred = explicit.length ? [] : lines.filter(({ text, block }, index) => {
    const next = lines[index + 1];
    if (!isName(text) || !next || !collectDates(fold(next.text)).spans.length) return false;
    const nearby = lines.slice(index + 1, index + 5);
    const boundary = nearby.findIndex((line, offset) =>
      !isContinuation(offset ? nearby[offset - 1].block : block, line.block));
    const details = parseAnswer((boundary < 0 ? nearby : nearby.slice(0, boundary))
      .map((line) => line.text).join("\n"));
    return Boolean(details.inicio.value && details.quantidade.value);
  }).map(({ text }) => text);
  const names = [...new Map([...explicit, ...inferred].map((name) => [fold(name), name])).values()];
  if (names.length > 1) return { status: "ambiguo", alternatives: names, reason: "nomes-conflitantes" };
  if (!names.length) return undefined;
  return explicit.length
    ? { status: "pronto", value: names[0] }
    : { status: "ambiguo", value: names[0], reason: "nome-inferido" };
}

function parseAnswer(raw: string): Pick<PrintSuggestions, "data" | "inicio" | "fim" | "quantidade"> {
  const folded = fold(stripLinks(raw));
  const dates = collectDates(folded);
  let rest = maskSpans(folded, dates.spans);
  const times = collectTimes(rest);
  rest = maskSpans(rest, times.spans);
  const quantity = collectQuantity(rest);

  return {
    data: dates.field,
    inicio: times.inicio,
    fim: times.fim,
    quantidade: quantity,
  };
}

function collectDates(text: string): { field: FieldSuggestion<CivilDate>; spans: Array<[number, number]> } {
  const found: CivilDate[] = [];
  const spans: Array<[number, number]> = [];
  let invalid = false;

  const take = (match: RegExpExecArray, date: CivilDate | null) => {
    spans.push([match.index, match.index + match[0].length]);
    if (date) found.push(date);
    else invalid = true;
  };

  for (const match of scan(text, DATE_NUM)) {
    take(match, civilDate(Number(match[1]), Number(match[2]), yearOf(match[3])));
  }
  for (const match of scan(text, DATE_WORD)) {
    const month = MONTHS.indexOf(match[2]) + 1;
    take(match, civilDate(Number(match[1]), month, yearOf(match[3])));
  }

  return { field: dateField(found, invalid), spans };
}

function dateField(found: CivilDate[], invalid: boolean): FieldSuggestion<CivilDate> {
  const unique = dedupeDates(found);
  if (!unique.length) return invalid ? { status: "ausente", reason: "data-invalida" } : { status: "ausente" };
  const [first] = unique;
  const sameDay = unique.every((item) => item.day === first.day && item.month === first.month);
  if (!sameDay) return dateConflict(unique);
  const years = unique.map((item) => item.year).filter((year): year is number => year !== undefined);
  const distinctYears = [...new Set(years)];
  if (distinctYears.length > 1) return dateConflict(unique);
  if (distinctYears.length === 1) return { status: "pronto", value: { day: first.day, month: first.month, year: distinctYears[0] } };
  return { status: "parcial", value: { day: first.day, month: first.month }, reason: "ano-ausente" };
}

function collectTimes(text: string): {
  inicio: FieldSuggestion<string>;
  fim: FieldSuggestion<string>;
  spans: Array<[number, number]>;
} {
  const ranges: Array<{ start: string; end: string }> = [];
  const spans: Array<[number, number]> = [];
  let invalid = false;

  for (const match of scan(text, TIME_RANGE)) {
    spans.push([match.index, match.index + match[0].length]);
    const start = clock(match[1], match[2] ?? match[3]);
    const end = clock(match[4], match[5] ?? match[6]);
    if (!start || !end || start === end) invalid = true;
    else ranges.push({ start, end });
  }

  const unique = dedupeRanges(ranges);
  if (!unique.length) {
    const empty: FieldSuggestion<string> = invalid ? { status: "ausente", reason: "horario-invalido" } : { status: "ausente" };
    return { inicio: empty, fim: empty, spans };
  }
  if (unique.length > 1) {
    return {
      inicio: rangeClock(unique.map((range) => range.start)),
      fim: rangeClock(unique.map((range) => range.end)),
      spans,
    };
  }

  const [{ start, end }] = unique;
  if (minutes(end) < minutes(start)) {
    const flagged: FieldSuggestion<string> = { status: "ambiguo", reason: "possivel-virada-de-dia" };
    return {
      inicio: { ...flagged, value: start },
      fim: { ...flagged, value: end },
      spans,
    };
  }

  return {
    inicio: clockField(start),
    fim: clockField(end),
    spans,
  };
}

function clockField(value: string): FieldSuggestion<string> {
  if (value > "22:00") return { status: "pronto", value, reason: "depois-das-22h" };
  return { status: "pronto", value };
}

function collectQuantity(text: string): FieldSuggestion<number> {
  let range = false;
  const spans: Array<[number, number]> = [];
  for (const match of scan(text, QTY_RANGE)) {
    const left = Number(match[1]);
    const right = Number(match[2]);
    const unit = Boolean(match[3]);
    if (!Number.isInteger(left) || !Number.isInteger(right) || left < 1 || right < 1 || left === right) continue;
    if (!unit && left <= 23 && right <= 23) continue;
    range = true;
    spans.push([match.index, match.index + match[0].length]);
  }
  if (range) return { status: "ambiguo", reason: "quantidade-em-faixa" };

  const singles = new Set<number>();
  const rest = maskSpans(text, spans);
  for (const match of scan(rest, QTY_ONE)) {
    const value = Number(match[1] ?? match[2]);
    if (value >= 1) singles.add(value);
  }
  if (singles.size === 1) return { status: "pronto", value: [...singles][0] };
  if (singles.size > 1) return conflict("quantidades-conflitantes", [...singles]);
  return { status: "ausente" };
}

function collectCategory(raw: string): FieldSuggestion<EventCategory> {
  const folded = fold(stripLinks(raw));
  const found = [...new Set(CATEGORIES.filter(([, pattern]) => pattern.test(folded)).map(([category]) => category))];
  if (found.length > 1) return conflict("categorias-conflitantes", found);
  if (found.length === 1) return { status: "pronto", value: found[0], reason: "somente-tipo-evento" };
  return { status: "ausente" };
}

function collectOrigin(raw: string): FieldSuggestion<TrafficSource> {
  const folded = fold(stripLinks(raw));
  const found = [...new Set(ORIGINS.filter(([, pattern]) => pattern.test(folded)).map(([source]) => source))];
  if (found.length > 1) return conflict("origens-conflitantes", found);
  if (found.length === 1) return { status: "pronto", value: found[0] };
  if (UNKNOWN_CHANNEL.test(folded)) return { status: "ambiguo", reason: "selecao-manual" };
  if (/^outros?$/.test(folded) || /\boutros?\s+(canal|meio|lugar)\b/.test(folded)) {
    return { status: "pronto", value: TrafficSource.OTHER };
  }
  return { status: "ausente" };
}

function collectWhatsapp(headerText: string): FieldSuggestion<string> {
  const valid = new Set<string>();
  let sawInvalid = false;
  for (const match of scan(headerText, PHONE)) {
    const digits = nationalPhone(match[0]);
    if (digits) valid.add(digits);
    else if (match[0].replace(/\D/g, "").length >= 10) sawInvalid = true;
  }
  if (valid.size > 1) return { status: "ambiguo", reason: "numeros-distintos" };
  if (valid.size === 1) return { status: "pronto", value: formatWhatsapp([...valid][0]) };
  return sawInvalid ? { status: "ausente", reason: "numero-invalido" } : { status: "ausente" };
}

function nationalPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  if (digits.length < 10 || digits.length > 11 || digits.startsWith("0")) return null;
  if (/^(\d)\1{7,}$/.test(digits)) return null;
  return digits;
}

function downgrade(suggestions: PrintSuggestions): PrintSuggestions {
  return {
    ...(suggestions.nome && { nome: unclear(suggestions.nome) }),
    data: unclear(suggestions.data),
    inicio: unclear(suggestions.inicio),
    fim: unclear(suggestions.fim),
    quantidade: unclear(suggestions.quantidade),
    categoria: unclear(suggestions.categoria),
    origem: unclear(suggestions.origem),
    whatsapp: suggestions.whatsapp,
  };
}

function unclear<T>(field: FieldSuggestion<T>): FieldSuggestion<T> {
  if (field.status !== "pronto" && field.status !== "parcial") return field;
  return { status: "ambiguo", value: field.value, reason: "autoria-incerta" };
}

function isHeader(block: OcrBlock, page: OcrPage): boolean {
  const height = block.bounds.y1 - block.bounds.y0;
  const midY = (block.bounds.y0 + block.bounds.y1) / 2;
  if (midY > page.height * 0.16 || height > page.height * 0.12) return false;
  const text = cleanLabelLine(block.text);
  return !bareLabel(text) && !peelLabeled(text) && !containsEventSignal(text) && text.length <= 80;
}

function isQuestionBlock(text: string): boolean {
  const lines = text.split(/\n/).map((line) => fold(line)).filter(Boolean);
  if (lines.some((line) => peelLabeled(line))) return false;
  if (QUESTION_MARKERS.some((marker) => fold(text).includes(marker))) return true;
  return lines.length >= 2 && lines.every((line) => OPTION.test(line));
}

function isStamp(text: string): boolean {
  const folded = fold(text);
  if (/^\d{1,2}:\d{2}$/.test(folded)) return true;
  if (/^(hoje|ontem)$/.test(folded)) return true;
  if (/^(segunda|terca|quarta|quinta|sexta|sabado|domingo)(-feira)?$/.test(folded)) return true;
  return /^(hoje|ontem|(segunda|terca|quarta|quinta|sexta|sabado|domingo)(-feira)?), \d{1,2}(\/\d{1,2}(\/\d{2,4})?| de [a-z]+( de \d{4})?)$/.test(folded);
}

function isLinkOnly(text: string): boolean {
  return fold(stripLinks(text)).length === 0;
}

function isIgnoredLine(line: string): boolean {
  const folded = fold(line);
  if (!folded || STEM.test(folded) || /^exemplo\b/.test(folded)) return true;
  return QUESTION_MARKERS.some((marker) => folded.includes(marker));
}

function isMenuCluster(lines: string[], index: number): boolean {
  if (!OPTION.test(fold(lines[index]))) return false;
  const adjacent = (cursor: number) => cursor >= 0 && cursor < lines.length && OPTION.test(fold(lines[cursor]));
  return adjacent(index - 1) || adjacent(index + 1);
}

function speakerName(line: string): string | null {
  const match = fold(line).match(/^([a-z][a-z ]{1,24}):\s+\S/);
  if (!match) return null;
  const name = match[1].trim();
  if (SPEAKER_LABELS.has(name) || matchLabel(name)) return null;
  return name;
}

type LabeledField = "nome" | "data" | "inicio" | "fim" | "horario" | "quantidade" | "categoria" | "origem";

type LabeledLine = {
  field: LabeledField;
  value: string;
};

function peelLabeled(line: string): LabeledLine | null {
  const cleaned = stripLabelMarker(line);
  const colon = cleaned.indexOf(":");
  if (colon <= 0) return null;
  const label = fold(cleaned.slice(0, colon)).replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const value = stripLinks(cleaned.slice(colon + 1)).replace(/\s+/g, " ").trim();
  if (!value) return null;
  const field = matchLabel(label);
  if (!field) return null;
  return { field, value: field === "nome" ? value : fold(value) };
}

function stripLabelMarker(line: string): string {
  return line.trim().replace(/^(?:(?:\d{1,2}:\d{2}|\d{4})\s+(?=[•*·-]\s))?(?:[•*·-]|\d{1,2}[.)]\s)\s*/, "");
}

function isName(value: string): boolean {
  return /^\p{L}[\p{L}\p{M}'\u2019-]*(?:\s+\p{L}[\p{L}\p{M}'\u2019-]*){0,4}$/u.test(value)
    && !/^(oi|ola|bom|boa|nome|empresa|obrigad[oa])\b/.test(fold(value))
    && isEmpty(collectCategory(fold(value))) && isEmpty(collectOrigin(fold(value)));
}

function cleanLabelLine(line: string): string {
  return fold(stripLabelMarker(line));
}

function bareLabel(line: string): LabeledField | null {
  return matchLabel(line.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").replace(/[:?]$/, "").trim());
}

function isContinuation(previous: OcrBlock, next: OcrBlock): boolean {
  if (previous === next) return true;
  const gap = next.bounds.y0 - previous.bounds.y1;
  const height = previous.bounds.y1 - previous.bounds.y0;
  return gap >= -2 && gap <= height && Math.abs(next.bounds.x0 - previous.bounds.x0) <= height;
}

function isFieldValue(field: LabeledField, value: string): boolean {
  if (field === "nome") return isName(value);
  if (field === "inicio" || field === "fim") return singleClock(value)?.status === "pronto";
  if (field === "horario") return Boolean(collectTimes(value).inicio.value);
  if (field === "data") return Boolean(collectDates(value).field.value) && !isStamp(value);
  if (field === "quantidade") return parseQuantityValue(value).status === "pronto";
  if (field === "categoria") return collectCategory(value).status === "pronto";
  // A lone channel after a prompt may be the first option in a menu.
  return false;
}

function matchLabel(label: string): LabeledField | null {
  if (label === "nome") return "nome";
  if (/^data( do evento)?$/.test(label)) return "data";
  if (/^horario d[eo] (inicio|comeco)$/.test(label) || /^(inicio|comeco)$/.test(label)) return "inicio";
  if (/^horario d[eo] (fim|termino)$/.test(label) || /^(fim|termino)$/.test(label)) return "fim";
  if (/^horario$/.test(label)) return "horario";
  if (/^(quantidade( de pessoas)?|(?:numero( estimado)?|n[º°o]) de (pessoas|convidados)|qtd( de pessoas)?|convidados|pessoas)$/.test(label)) return "quantidade";
  if (/^(tipo( de evento)?|categoria)$/.test(label)) return "categoria";
  if (/^(origem|como (nos|voce) conheceu\b.*|por onde (nos|voce) conheceu\b.*|canal pelo qual\b.*)$/.test(label)) return "origem";
  return null;
}

function suggestionsFromLabeled(lines: LabeledLine[]): Omit<PrintSuggestions, "whatsapp" | "nome"> {
  let data = empty<CivilDate>();
  let inicio = empty<string>();
  let fim = empty<string>();
  let quantidade = empty<number>();
  let categoria = empty<EventCategory>();
  let origem = empty<TrafficSource>();

  for (const line of lines) {
    if (line.field === "data") data = mergeDate(data, collectDates(line.value).field);
    if (line.field === "inicio" || line.field === "fim") {
      const parsed = parseDirectedClock(line.value, line.field);
      inicio = mergeClock(inicio, parsed.inicio);
      fim = mergeClock(fim, parsed.fim);
    }
    if (line.field === "horario") {
      const times = collectTimes(line.value);
      if (isEmpty(times.inicio) && isEmpty(times.fim)) continue;
      inicio = mergeClock(inicio, times.inicio);
      fim = mergeClock(fim, times.fim);
    }
    if (line.field === "quantidade") quantidade = mergeQuantity(quantidade, parseQuantityValue(line.value));
    if (line.field === "categoria") categoria = mergeChoice(categoria, collectCategory(line.value), "categorias-conflitantes");
    if (line.field === "origem") origem = mergeChoice(origem, collectOrigin(line.value), "origens-conflitantes");
  }

  return { data, inicio, fim, quantidade, categoria, origem };
}

function parseDirectedClock(value: string, side: "inicio" | "fim"): { inicio: FieldSuggestion<string>; fim: FieldSuggestion<string> } {
  const single = singleClock(value);
  if (single) {
    return side === "inicio"
      ? { inicio: single, fim: empty() }
      : { inicio: empty(), fim: single };
  }
  const times = collectTimes(value);
  if (!isEmpty(times.inicio) || !isEmpty(times.fim)) return { inicio: times.inicio, fim: times.fim };
  const invalid: FieldSuggestion<string> = { status: "ausente", reason: "horario-invalido" };
  return side === "inicio" ? { inicio: invalid, fim: empty() } : { inicio: empty(), fim: invalid };
}

function singleClock(value: string): FieldSuggestion<string> | null {
  const match = /^(\d{1,2})(?::(\d{2})|h(\d{2})?)?$/.exec(value.trim());
  if (!match) return null;
  const parsed = clock(match[1], match[2] ?? match[3]);
  if (!parsed) return { status: "ausente", reason: "horario-invalido" };
  return clockField(parsed);
}

function parseQuantityValue(value: string): FieldSuggestion<number> {
  const parsed = collectQuantity(value);
  if (!isEmpty(parsed)) return parsed;
  if (/^\d{1,4}$/.test(value)) {
    const count = Number(value);
    if (count >= 1) return { status: "pronto", value: count };
  }
  return empty();
}

function mergeDate(left: FieldSuggestion<CivilDate>, right: FieldSuggestion<CivilDate>): FieldSuggestion<CivilDate> {
  if (isEmpty(left)) return right;
  if (isEmpty(right)) return left;
  if (sameDate(left, right)) return preferDate(left, right);
  return dateConflict(dedupeDates([
    ...(left.alternatives ?? (left.value ? [left.value] : [])),
    ...(right.alternatives ?? (right.value ? [right.value] : [])),
  ]));
}

function dateConflict(dates: CivilDate[]): FieldSuggestion<CivilDate> {
  const alternatives = dates.filter((date) => date.year !== undefined
    || !dates.some((other) => other.year !== undefined && other.day === date.day && other.month === date.month));
  return { status: "ambiguo", reason: "datas-conflitantes", alternatives };
}

function sameDate(left: FieldSuggestion<CivilDate>, right: FieldSuggestion<CivilDate>): boolean {
  if (!left.value || !right.value) return false;
  if (left.value.day !== right.value.day || left.value.month !== right.value.month) return false;
  if (left.value.year !== undefined && right.value.year !== undefined && left.value.year !== right.value.year) return false;
  return left.status !== "ambiguo" && right.status !== "ambiguo";
}

function preferDate(left: FieldSuggestion<CivilDate>, right: FieldSuggestion<CivilDate>): FieldSuggestion<CivilDate> {
  const day = left.value?.day ?? right.value?.day;
  const month = left.value?.month ?? right.value?.month;
  const year = left.value?.year ?? right.value?.year;
  if (day === undefined || month === undefined) return { status: "ambiguo", reason: "datas-conflitantes" };
  if (year === undefined) return { status: "parcial", value: { day, month }, reason: "ano-ausente" };
  return { status: "pronto", value: { day, month, year } };
}

function mergeClock(left: FieldSuggestion<string>, right: FieldSuggestion<string>): FieldSuggestion<string> {
  if (isEmpty(left)) return right;
  if (isEmpty(right)) return left;
  if (left.value && right.value && left.value === right.value && left.status !== "ambiguo" && right.status !== "ambiguo") {
    return left.reason === "depois-das-22h" || right.reason === "depois-das-22h"
      ? { status: "pronto", value: left.value, reason: "depois-das-22h" }
      : { status: "pronto", value: left.value };
  }
  return conflict("horarios-conflitantes", [...fieldValues(left), ...fieldValues(right)]);
}

function rangeClock(times: string[]): FieldSuggestion<string> {
  return times.every((time) => time === times[0]) ? clockField(times[0]) : conflict("horarios-conflitantes", times);
}

function mergeQuantity(left: FieldSuggestion<number>, right: FieldSuggestion<number>): FieldSuggestion<number> {
  if (isEmpty(left)) return right;
  if (isEmpty(right)) return left;
  if (left.reason === "quantidade-em-faixa" || right.reason === "quantidade-em-faixa") {
    return { status: "ambiguo", reason: "quantidade-em-faixa" };
  }
  if (left.status === "pronto" && right.status === "pronto" && left.value === right.value) return left;
  return conflict("quantidades-conflitantes", [...fieldValues(left), ...fieldValues(right)]);
}

function mergeChoice<T>(left: FieldSuggestion<T>, right: FieldSuggestion<T>, reason: string): FieldSuggestion<T> {
  if (isEmpty(left)) return right;
  if (isEmpty(right)) return left;
  if (left.status === "pronto" && right.status === "pronto" && left.value === right.value) {
    return left.reason ? left : right;
  }
  return conflict(reason, [...fieldValues(left), ...fieldValues(right)]);
}

function fieldValues<T>(field: FieldSuggestion<T>): T[] {
  return field.alternatives ?? (field.value === undefined ? [] : [field.value]);
}

function conflict<T>(reason: string, values: T[]): FieldSuggestion<T> {
  const alternatives = [...new Set(values)];
  return { status: "ambiguo", reason, ...(alternatives.length && { alternatives }) };
}

function isEmpty<T>(field: FieldSuggestion<T>): boolean {
  return field.status === "ausente" && !field.reason;
}

function empty<T>(): FieldSuggestion<T> {
  return { status: "ausente" };
}

function containsEventSignal(text: string): boolean {
  return new RegExp(DATE_NUM.source).test(text)
    || new RegExp(DATE_WORD.source).test(text)
    || new RegExp(TIME_RANGE.source).test(text)
    || /\b(pessoas|convidados|pax)\b/.test(text);
}

function scan(text: string, regex: RegExp): Iterable<RegExpExecArray> {
  return text.matchAll(new RegExp(regex.source, "g"));
}

function stripLinks(text: string): string {
  return text.replace(/https?:\/\/\S+/gi, " ").replace(/\bwww\.\S+/gi, " ");
}

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function yearOf(raw: string | undefined): number | undefined | null {
  if (!raw) return undefined;
  if (raw.length === 2) return 2000 + Number(raw);
  if (raw.length === 4) return Number(raw);
  return null;
}

function civilDate(day: number, month: number, year: number | undefined | null): CivilDate | null {
  if (year === null || !validDay(day, month, year ?? undefined)) return null;
  return year === undefined ? { day, month } : { day, month, year };
}

function validDay(day: number, month: number, year?: number): boolean {
  if (month < 1 || month > 12 || day < 1 || (year !== undefined && (year < 2000 || year > 2099))) return false;
  if (month !== 2) return day <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (year === undefined) return day <= 29;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return day <= (leap ? 29 : 28);
}

function clock(hourRaw: string, minuteRaw: string | undefined): string | null {
  const hour = Number(hourRaw);
  const minute = minuteRaw === undefined || minuteRaw === "" ? 0 : Number(minuteRaw);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function minutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function dedupeDates(found: CivilDate[]): CivilDate[] {
  const seen = new Set<string>();
  return found.filter((date) => {
    const key = `${date.day}-${date.month}-${date.year ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function dedupeRanges(ranges: Array<{ start: string; end: string }>): Array<{ start: string; end: string }> {
  const seen = new Set<string>();
  return ranges.filter((range) => {
    const key = `${range.start}-${range.end}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function maskSpans(text: string, spans: Array<[number, number]>): string {
  if (!spans.length) return text;
  const chars = text.split("");
  for (const [start, end] of spans) {
    for (let index = start; index < end && index < chars.length; index += 1) chars[index] = " ";
  }
  return chars.join("");
}
