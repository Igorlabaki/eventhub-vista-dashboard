import { z } from "zod";
import { loadSellerSpace, sellerSpaceAccess } from "./seller-session";
import { REPORT_MONTHS } from "@/components/reports/report-metrics";
import type { ReportPeriod } from "@/components/reports/report-period";

export const SELLER_REPORT_TABS = [
  { value: "orcamentos", label: "ORÇAMENTOS" },
  { value: "eventos", label: "EVENTOS" },
  { value: "comissoes", label: "COMISSÕES" },
] as const;

export type SellerReportTab = typeof SELLER_REPORT_TABS[number]["value"];

export const SELLER_COMMISSION_TABS = [
  { value: "comissoes", label: "Comissões" },
  { value: "taxas", label: "Visão geral" },
  { value: "incentivos", label: "Incentivos" },
] as const;

export type SellerCommissionTab = typeof SELLER_COMMISSION_TABS[number]["value"];
export type SellerStatementStatus = "DUE" | "ZERO" | "PAID" | "VOID" | "REVIEW";
export type SellerStatementFilters = { status?: SellerStatementStatus; category?: string; q?: string };

export function sellerCommissionTab(search: string): SellerCommissionTab {
  const value = new URLSearchParams(search.replace(/^\?/, "")).get("aba");
  return value === "taxas" || value === "incentivos" ? value : "comissoes";
}

export function sellerCommissionSearch(search: string, tab: SellerCommissionTab): string {
  const params = new URLSearchParams(search.replace(/^\?/, ""));
  if (tab === "comissoes") params.delete("aba");
  else params.set("aba", tab);
  const query = params.toString();
  return query ? `?${query}` : "";
}

const cents = z.string().regex(/^-?\d+$/);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const point = z.object({ date: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/) });
const categories = z.array(z.object({ category: z.string().nullable(), count: z.number() }));
const event = z.object({ reference: z.string(), date, category: z.string().nullable() });

const report = z.object({
  venueName: z.string(),
  logoUrl: z.string().nullable().optional().default(null),
  slogan: z.string().nullable().optional().default(null),
  proposalPrimaryColor: z.string().nullable().optional().default(null),
  proposalSecondaryColor: z.string().nullable().optional().default(null),
  proposalTextColor: z.string().nullable().optional().default(null),
  activeSince: date.nullable(),
  status: z.enum(["ok", "before-activation", "activation-unknown"]),
  period: z.object({ year: z.string(), month: z.number().nullable(), start: date.nullable(), end: date }),
});
const reportSchema = z.discriminatedUnion("tab", [
  report.extend({ tab: z.literal("orcamentos"), data: z.object({
    indicated: z.number(), approved: z.number(), conversionRate: z.number().nullable(),
    categories, series: z.array(point.extend({ indicated: z.number(), approved: z.number() })),
  }).nullable() }),
  report.extend({ tab: z.literal("eventos"), data: z.object({
    confirmed: z.number(), guestCount: z.number(), categories, upcoming: z.array(event),
    series: z.array(point.extend({ confirmed: z.number() })),
  }).nullable() }),
  report.extend({ tab: z.literal("comissoes"), data: z.object({
    generatedCents: cents, netReceivedCents: cents, currentPendingCents: cents, balanceAsOf: date,
    series: z.array(point.extend({ generatedCents: cents, netReceivedCents: cents })),
    categoryOptions: z.array(z.object({ key: z.string() })).default([]),
    statement: z.object({
      items: z.array(event.extend({
        rowKey: z.string(), kind: z.enum(["ACCRUAL", "PAY", "REVERSE"]),
        status: z.enum(["DUE", "ZERO", "PAID", "VOID", "REVIEW"]),
        amountCents: cents, basisCents: cents, rateBps: z.number(), endedDate: date.nullable(),
        rateOrigin: z.enum(["GENERAL", "CATEGORY", "INCENTIVE"]).nullable().default(null),
        eventLabel: z.string().default(""),
        publicRef: z.string().default(""),
        pendingAmountCents: cents.optional(),
      })),
      nextCursor: z.string().nullable(),
    }),
  }).nullable() }),
]);

// Zod infers required keys as optional with this project's strictNullChecks setting.
type ParsedShape<T> = T extends object ? { [Key in keyof T]-?: ParsedShape<T[Key]> } : T;
export type SellerTabReport = ParsedShape<z.infer<typeof reportSchema>>;

export function sellerStatementQuery(
  period: ReportPeriod,
  tab: SellerReportTab,
  cursor?: string,
  filters: SellerStatementFilters = {},
): string {
  const month = period.month === null ? "" : String(period.month).padStart(2, "0");
  const query = new URLSearchParams({ year: period.year, month, tab });
  if (cursor) query.set("cursor", cursor);
  if (tab === "comissoes") {
    if (filters.status) query.set("status", filters.status);
    if (filters.category) query.set("category", filters.category);
    const q = filters.q?.trim();
    if (q) query.set("q", q);
  }
  return query.toString();
}

export async function loadSellerTab(
  access: NonNullable<ReturnType<typeof sellerSpaceAccess>>,
  period: ReportPeriod,
  tab: SellerReportTab,
  cursor?: string,
  filters: SellerStatementFilters = {},
  fetchImpl: typeof fetch = fetch,
): Promise<SellerTabReport | "denied" | "space-denied"> {
  const query = new URLSearchParams(sellerStatementQuery(period, tab, cursor, filters));
  const path = `/reports?${query}`;
  const result = await loadSellerSpace<unknown>(access, path, async (session) => {
    const base = String(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
    const response = await fetchImpl(`${base}/seller-auth${path}`, { headers: { "x-seller-session": session } });
    if (response.status === 401) return "denied";
    if (!response.ok) throw new Error("Falha ao consultar os relatórios do vendedor.");
    return response.json();
  });
  if (result === "denied" || result === "space-denied") return result;
  const parsed = reportSchema.parse(result);
  if (parsed.tab !== tab || parsed.period.year !== period.year || parsed.period.month !== period.month) {
    throw new Error("Relatório fora do período selecionado.");
  }
  return parsed as SellerTabReport;
}

export function reportCivilLabel(isoDate: string) {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export function sellerReportPeriod(period: ReportPeriod, activeSince: string | null): ReportPeriod {
  if (!activeSince) return period;
  const [firstYear, firstMonth] = activeSince.split("-");
  if (period.year < firstYear) return { year: firstYear, month: null };
  if (period.year === firstYear && period.month !== null && period.month < Number(firstMonth)) {
    return { ...period, month: null };
  }
  return period;
}

export function sellerChartDates(period: NonNullable<SellerTabReport["period"]>) {
  if (!period.start) return [];
  const start = period.start;
  const [year, month, day] = start.split("-").map(Number);
  if (period.month === null) {
    return REPORT_MONTHS.slice(month - 1).map((label, index) => ({
      date: `${year}-${String(month + index).padStart(2, "0")}`, label,
    }));
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: lastDay - day + 1 }, (_, index) => {
    const label = String(index + day).padStart(2, "0");
    return { date: `${start.slice(0, 7)}-${label}`, label };
  });
}
