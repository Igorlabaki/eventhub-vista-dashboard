import { AverageMonthData, EventCategoryCount, TrafficSource } from "@/types/venue";
import { EVENT_CATEGORY_OPTIONS } from "@/lib/event-category";

export const REPORT_MONTHS = [
  "jan.", "fev.", "mar.", "abr.", "mai.", "jun.",
  "jul.", "ago.", "set.", "out.", "nov.", "dez.",
] as const;

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export const TRAFFIC_SOURCES = [
  { name: "Instagram", key: "instagram", color: "#E94F4A", social: true },
  { name: "TikTok", key: "tikTok", color: "#3ED6C5", social: true },
  { name: "Outros", key: "other", color: "#3A6DF0", social: false },
  { name: "Google", key: "google", color: "#A259F7", social: false },
  { name: "Amigos", key: "friend", color: "#FFD600", social: false },
  { name: "Vendedor", key: "seller", color: "#0F766E", social: false },
  { name: "ChatGPT", key: "chatgpt", color: "#111827", social: false },
  { name: "Airbnb", key: "airbnb", color: "#F75C9C", social: false },
  { name: "Facebook", key: "facebook", color: "#3B5998", social: true },
] as const;

export const UNCATEGORIZED_LABEL = "Sem categoria";

const CATEGORY_COLORS: Record<string, string> = {
  CORPORATE: "#6d5ef5",
  BIRTHDAY: "#E94F4A",
  BACHELOR_PARTY: "#F75C9C",
  WEDDING: "#3ED6C5",
  COFFEE_BREAK: "#f59e0b",
  OTHER: "#3A6DF0",
};

const UNCATEGORIZED_COLOR = "#cbd5e1";

export interface CategorySlice {
  key: string | null;
  name: string;
  value: number;
  amount: number;
  percent: number;
  color: string;
}

export type ReportKind = "orcamentos" | "eventos";
export type DeltaTone = "up" | "down" | "flat" | "none";

export interface YearTotals {
  count: number;
  amount: number;
  guests: number;
  approved: number;
  proposals: number;
}

export interface MonthRow {
  month: string;
  count: number;
  total: number;
  guestNumber: number;
}

export interface PreviousMonths {
  count: number[];
  approved: number[];
  proposals: number[];
  amount?: number[];
  guests?: number[];
}

export interface AverageMonths {
  count: number[];
  rate: number[];
}

export interface ReportInput {
  kind: ReportKind;
  year: string;
  previousYear: string;
  current: YearTotals;
  previous: YearTotals | null;
  countMonths: number[];
  amountMonths: number[];
  guestMonths: number[];
  approvedMonths: number[];
  proposalMonths: number[];
  traffic: TrafficSource[];
  categories?: EventCategoryCount[];
  previousMonths?: PreviousMonths | null;
  averageMonths?: AverageMonths | null;
  /** 1–12 recorta os KPIs; ausente ou null mantem o ano. A serie de doze meses fica. */
  month?: number | null;
}

export interface ReportDelta {
  text: string | null;
  tone: DeltaTone;
  aria: string;
}

export interface ReportModel {
  kpis: Array<{
    key: "count" | "conversion" | "ticket" | "people";
    label: string;
    value: string;
    spark: number[];
    color: string;
    delta: ReportDelta;
  }>;
  chartTitle: string;
  chartSubtitle: string;
  quantityToggle: string;
  leadsSubtitle: string;
  insightsSubtitle: string;
  quantitySeries: number[];
  conversionSeries: (number | null)[];
  previousLabel: string;
  previousQuantitySeries: number[] | null;
  previousConversionSeries: (number | null)[] | null;
  averageQuantitySeries: number[] | null;
  averageConversionSeries: number[] | null;
  traffic: Array<{ name: string; value: number; percent: number; color: string }>;
  categories: CategorySlice[];
  categoriesTotal: number;
  categoriesNoun: string;
  categoriesSubtitle: string;
  bestMonth: string | null;
  participationLabel: string;
  participation: string | null;
  topChannel: string | null;
  socialLeader: string | null;
}

export function alignMonths(rows: MonthRow[] | undefined, pick: "count" | "total" | "guestNumber"): number[] {
  return REPORT_MONTHS.map((name) => {
    const found = rows?.find((row) => row.month === name);
    return found ? found[pick] || 0 : 0;
  });
}

/** `null` quando a rota nao trouxe media (sem anos com receita ou sem `average=true`). */
export function averageMonths(
  points: AverageMonthData[] | undefined,
  countKey: "proposals" | "approved",
): AverageMonths | null {
  if (!points || points.length === 0) return null;
  const pick = (key: "proposals" | "approved" | "rate") => REPORT_MONTHS.map((name) => {
    const found = points.find((point) => point.month === name);
    return found ? found[key] || 0 : 0;
  });
  return { count: pick(countKey), rate: pick("rate") };
}

/** Maior resto: os percentuais inteiros sempre somam 100. */
function wholePercents(values: number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return values.map(() => 0);
  const raw = values.map((value) => (value / total) * 100);
  const result = raw.map(Math.floor);
  let left = 100 - result.reduce((sum, value) => sum + value, 0);
  raw
    .map((value, index) => ({ index, rest: value - result[index] }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ index }) => {
      if (left <= 0) return;
      result[index] += 1;
      left -= 1;
    });
  return result;
}

/** Categorias com quantidade no ano, da maior para a menor; valor desconhecido soma em `Outro`. */
export function buildCategorySlices(counts: EventCategoryCount[] | undefined): CategorySlice[] {
  const totals = new Map<string | null, { count: number; amount: number }>();
  (counts ?? []).forEach(({ key, count, amount }) => {
    const known = key === null || EVENT_CATEGORY_OPTIONS.some((option) => option.value === key);
    const slot = known ? key : "OTHER";
    const current = totals.get(slot) ?? { count: 0, amount: 0 };
    totals.set(slot, { count: current.count + (count || 0), amount: current.amount + (amount || 0) });
  });
  const entries = [
    ...EVENT_CATEGORY_OPTIONS.map((option) => ({
      key: option.value as string | null,
      name: option.label,
      color: CATEGORY_COLORS[option.value],
    })),
    { key: null, name: UNCATEGORIZED_LABEL, color: UNCATEGORIZED_COLOR },
  ]
    .map((entry) => {
      const total = totals.get(entry.key) ?? { count: 0, amount: 0 };
      return { ...entry, value: total.count, amount: total.amount };
    })
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);
  const percents = wholePercents(entries.map((entry) => entry.value));
  return entries.map((entry, index) => ({ ...entry, percent: percents[index] }));
}

function pad(values: number[]): number[] {
  return REPORT_MONTHS.map((_, index) => values[index] || 0);
}

function rate(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return (part / whole) * 100;
}

function percentDelta(current: number, previous: number | null): number | null {
  if (previous === null || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function toneOf(value: number | null): DeltaTone {
  if (value === null) return "none";
  if (value > 0) return "up";
  if (value < 0) return "down";
  return "flat";
}

function percentText(value: number | null, previousYear: string, phrase: "full" | "short"): ReportDelta {
  if (value === null) {
    return { text: null, tone: "none", aria: "sem comparação com o ano anterior" };
  }
  const visible = `${value > 0 ? "+" : ""}${value}%`;
  const suffix = phrase === "full" ? `em relação a ${previousYear}` : `vs. ${previousYear}`;
  return { text: `${visible} ${suffix}`, tone: toneOf(value), aria: `${visible} ${suffix}` };
}

function pointsText(value: number | null, previousYear: string): ReportDelta {
  if (value === null) {
    return { text: null, tone: "none", aria: "sem comparação com o ano anterior" };
  }
  const number = Math.abs(value).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  const text = `${sign}${number} p.p. vs. ${previousYear}`;
  return { text, tone: toneOf(value), aria: text };
}

function money(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function rawAverage(part: number, count: number): number {
  if (count <= 0) return 0;
  return part / count;
}

export function buildReportModel(input: ReportInput): ReportModel {
  const countMonths = pad(input.countMonths);
  const amountMonths = pad(input.amountMonths);
  const guestMonths = pad(input.guestMonths);
  const approvedMonths = pad(input.approvedMonths);
  const proposalMonths = pad(input.proposalMonths);
  const noun = input.kind === "orcamentos" ? "orçamentos" : "eventos";
  const monthIndex = input.month ? input.month - 1 : -1;
  const picked = (series: number[], fallback: number) => (monthIndex < 0 ? fallback : series[monthIndex] || 0);
  const count = picked(countMonths, input.current.count);
  const amount = picked(amountMonths, input.current.amount);
  const guests = picked(guestMonths, input.current.guests);
  const approved = picked(approvedMonths, input.current.approved);
  const proposals = picked(proposalMonths, input.current.proposals);
  const previousCount = monthIndex < 0 ? input.previous?.count ?? null : (input.previousMonths ? pad(input.previousMonths.count)[monthIndex] || 0 : null);
  const previousAmount = monthIndex < 0
    ? input.previous?.amount ?? null
    : (input.previousMonths?.amount ? pad(input.previousMonths.amount)[monthIndex] || 0 : null);
  const previousGuests = monthIndex < 0
    ? input.previous?.guests ?? null
    : (input.previousMonths?.guests ? pad(input.previousMonths.guests)[monthIndex] || 0 : null);
  const previousApproved = monthIndex < 0 ? input.previous?.approved ?? null : (input.previousMonths ? pad(input.previousMonths.approved)[monthIndex] || 0 : null);
  const previousProposals = monthIndex < 0 ? input.previous?.proposals ?? null : (input.previousMonths ? pad(input.previousMonths.proposals)[monthIndex] || 0 : null);
  const currentRate = rate(approved, proposals);
  const previousRate = previousApproved !== null && previousProposals !== null ? rate(previousApproved, previousProposals) : 0;
  const points = proposals > 0 && previousProposals !== null && previousProposals > 0
    ? Math.round((currentRate - previousRate) * 10) / 10
    : null;
  const currentPeople = rawAverage(guests, count);
  const previousPeople = previousGuests !== null && previousCount !== null ? rawAverage(previousGuests, previousCount) : null;
  const currentTicket = rawAverage(amount, count);
  const previousTicket = previousAmount !== null && previousCount !== null ? rawAverage(previousAmount, previousCount) : null;
  const periodName = monthIndex < 0 ? input.year : `${MONTH_NAMES[monthIndex]} de ${input.year}`;

  const totalClicks = input.traffic.reduce((sum, source) => {
    const known = TRAFFIC_SOURCES.some((item) => item.key.toLowerCase() === source.name.toLowerCase());
    return known ? sum + source.count : sum;
  }, 0);
  const traffic = TRAFFIC_SOURCES.map((source) => {
    const found = input.traffic.find((item) => item.name.toLowerCase() === source.key.toLowerCase());
    const value = found?.count || 0;
    const percent = totalClicks > 0 ? Math.round((value / totalClicks) * 100) : 0;
    return { name: source.name, value, percent, color: source.color, social: source.social };
  }).sort((a, b) => b.value - a.value);

  const categories = buildCategorySlices(input.categories);

  const monthTotal = countMonths.reduce((sum, value) => sum + value, 0);
  let bestIndex = -1;
  if (monthIndex < 0) {
    countMonths.forEach((value, index) => {
      if (value > 0 && (bestIndex === -1 || value >= countMonths[bestIndex])) bestIndex = index;
    });
  }

  const top = traffic.find((item) => item.value > 0) ?? null;
  const social = [...traffic].filter((item) => item.social && item.value > 0).sort((a, b) => b.value - a.value)[0] ?? null;

  let previousConversion: (number | null)[] | null = null;
  if (input.previousMonths) {
    const previousApproved = pad(input.previousMonths.approved);
    previousConversion = pad(input.previousMonths.proposals).map((proposals, index) => proposals ? rate(previousApproved[index], proposals) : null);
  }

  return {
    kpis: [
      {
        key: "count",
        label: input.kind === "orcamentos" ? "Total de orçamentos" : "Total de eventos",
        value: String(count),
        spark: countMonths,
        color: "#7c3aed",
        delta: percentText(percentDelta(count, previousCount), input.previousYear, "full"),
      },
      {
        key: "conversion",
        label: "Taxa de conversão",
        value: proposals ? `${currentRate.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}%` : "indisponível",
        spark: proposalMonths.map((proposals, index) => rate(approvedMonths[index], proposals)),
        color: "#059669",
        delta: pointsText(points, input.previousYear),
      },
      {
        key: "ticket",
        label: "Ticket médio",
        value: count ? money(currentTicket) : "indisponível",
        spark: countMonths.map((count, index) => rawAverage(amountMonths[index], count)),
        color: "#7c3aed",
        delta: percentText(count ? percentDelta(currentTicket, previousTicket) : null, input.previousYear, "short"),
      },
      {
        key: "people",
        label: "Pessoas em média",
        value: String(Math.round(currentPeople)),
        spark: countMonths.map((count, index) => (count > 0 ? guestMonths[index] / count : 0)),
        color: "#7c3aed",
        delta: percentText(percentDelta(currentPeople, previousPeople), input.previousYear, "short"),
      },
    ],
    chartTitle: input.kind === "orcamentos" ? "Orçamentos por mês" : "Eventos por mês",
    chartSubtitle: monthIndex < 0 ? `Evolução mensal de ${noun} em ${input.year}` : periodName,
    quantityToggle: input.kind === "orcamentos" ? "Orçamentos" : "Eventos",
    leadsSubtitle: `Canais de entrada dos ${noun}`,
    insightsSubtitle: `Destaques de ${periodName}`,
    quantitySeries: countMonths,
    conversionSeries: proposalMonths.map((proposals, index) => proposals ? rate(approvedMonths[index], proposals) : null),
    previousLabel: input.previousYear,
    previousQuantitySeries: input.previousMonths ? pad(input.previousMonths.count) : null,
    previousConversionSeries: previousConversion,
    averageQuantitySeries: input.averageMonths ? pad(input.averageMonths.count) : null,
    averageConversionSeries: input.averageMonths ? pad(input.averageMonths.rate) : null,
    traffic: traffic.map(({ name, value, percent, color }) => ({ name, value, percent, color })),
    categories,
    categoriesTotal: categories.reduce((sum, slice) => sum + slice.value, 0),
    categoriesNoun: noun,
    categoriesSubtitle: `${input.kind === "orcamentos" ? "Orçamentos" : "Eventos"} de ${periodName} por categoria do evento`,
    bestMonth: bestIndex >= 0 ? MONTH_NAMES[bestIndex] : null,
    participationLabel: bestIndex >= 0 ? `Participação de ${MONTH_NAMES[bestIndex].toLowerCase()}` : "Participação do mês",
    participation: bestIndex >= 0 && monthTotal > 0 ? `${Math.round((countMonths[bestIndex] / monthTotal) * 100)}%` : null,
    topChannel: top ? `${top.name} (${top.percent}%)` : null,
    socialLeader: social ? social.name : null,
  };
}
