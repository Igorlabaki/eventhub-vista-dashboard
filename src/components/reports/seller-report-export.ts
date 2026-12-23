import { sellerMoney } from "@/components/sellers/seller-panel-chrome";
import { categoryLabel, formatRate } from "./report-blocks";
import { buildCategorySlices } from "./report-metrics";
import { sellerSpaceAccess } from "@/lib/seller-session";
import {
  loadSellerTab,
  reportCivilLabel,
  sellerChartDates,
  type SellerReportTab,
  type SellerTabReport,
} from "@/lib/seller-report-tabs";
import type { ReportPeriod } from "./report-period";
import type { SellerExportSection } from "./report-export";
import { exportPeriodLabel } from "./report-export";
import type { PdfBlock, PdfSection, ReportPdfOutline } from "./report-pdf";
import { renderReportPdf } from "./report-pdf";
import { brandingFromVenue, resolveReportThemeWithLogo, type VenueBranding } from "./report-theme";

type SellerAccess = NonNullable<ReturnType<typeof sellerSpaceAccess>>;
type CommissionItem = NonNullable<Extract<SellerTabReport, { tab: "comissoes" }>["data"]>["statement"]["items"][number];

const ACTIVATION_UNKNOWN = "A data de início como vendedor neste espaço ainda precisa ser confirmada.";
const BEFORE_ACTIVATION = "O período selecionado é anterior ao início como vendedor neste espaço.";
const KIND_LABELS = { ACCRUAL: "Apuração", PAY: "Repasse", REVERSE: "Estorno" };
const STATUS_LABELS = { DUE: "A receber", ZERO: "Sem comissão", PAID: "Paga", VOID: "Cancelada", REVIEW: "Em revisão" };

export type SellerExportPayload = {
  venueName: string;
  branding: VenueBranding;
  reports: Partial<Record<SellerExportSection, SellerTabReport>>;
  statements: CommissionItem[];
};

export type SellerExportDeps = {
  loadTab: typeof loadSellerTab;
};

function activationMessage(status: SellerTabReport["status"]) {
  return status === "activation-unknown" ? ACTIVATION_UNKNOWN : BEFORE_ACTIVATION;
}

function trendBlock(
  title: string,
  report: SellerTabReport,
  series: Array<Record<string, string | number>>,
  fields: { key: string; label: string; color: string }[],
  currency = false,
): PdfBlock {
  const values = new Map(series.map((point) => [String(point.date), point]));
  const points = sellerChartDates(report.period).map((day) => ({
    label: day.label,
    values: fields.map(({ key }) => {
      const raw = Number(values.get(day.date)?.[key] ?? 0);
      return currency ? raw / 100 : raw;
    }),
  }));
  const formatValue = (value: number) => currency
    ? value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    : value.toLocaleString("pt-BR");
  return {
    title,
    subtitle: report.period.month === null ? "Por mês" : "Por dia",
    empty: series.length === 0 ? "Nenhum registro neste período." : undefined,
    chart: {
      kind: "bars",
      labels: points.map((point) => point.label),
      series: fields.map((field, index) => ({
        name: field.label,
        color: field.color,
        values: points.map((point) => point.values[index] || 0),
      })),
    },
    table: {
      head: ["Período", ...fields.map((field) => field.label)],
      rows: points.map((point) => [point.label, ...point.values.map((value) => formatValue(value))]),
    },
  };
}

function categoryBlock(categories: { category: string | null; count: number }[], noun: string): PdfBlock {
  const slices = buildCategorySlices(categories.map(({ category, count }) => ({ key: category, count, amount: 0 })));
  const total = categories.reduce((sum, item) => sum + item.count, 0);
  return {
    title: "Categorias dos eventos",
    subtitle: `Distribuição de ${noun} no período`,
    empty: total === 0 ? "Nenhum registro neste período." : undefined,
    chart: {
      kind: "donut",
      slices: slices.map((slice) => ({ name: slice.name, value: slice.value, color: slice.color })),
    },
    table: {
      head: ["Categoria", "Quantidade", "%"],
      rows: slices.map((slice) => [slice.name, String(slice.value), `${slice.percent}%`]),
    },
  };
}

export async function collectSellerReportExport(
  input: {
    access: SellerAccess;
    period: ReportPeriod;
    sections: SellerExportSection[];
  },
  deps: SellerExportDeps = { loadTab: loadSellerTab },
): Promise<SellerExportPayload> {
  const reports: SellerExportPayload["reports"] = {};
  let venueName = "";
  let branding: VenueBranding = brandingFromVenue(null);
  let statements: SellerExportPayload["statements"] = [];

  for (const section of input.sections) {
    const first = await deps.loadTab(input.access, input.period, section as SellerReportTab);
    if (first === "denied" || first === "space-denied") throw new Error("sessao");
    venueName = first.venueName;
    branding = brandingFromVenue({
      name: first.venueName,
      slogan: first.slogan,
      logoUrl: first.logoUrl,
      proposalPrimaryColor: first.proposalPrimaryColor,
      proposalSecondaryColor: first.proposalSecondaryColor,
      proposalTextColor: first.proposalTextColor,
    });
    reports[section] = first;
    if (section === "comissoes" && first.tab === "comissoes" && first.data) {
      const items = [...first.data.statement.items];
      let cursor = first.data.statement.nextCursor;
      while (cursor) {
        const next = await deps.loadTab(input.access, input.period, "comissoes", cursor);
        if (next === "denied" || next === "space-denied") throw new Error("sessao");
        if (next.tab !== "comissoes" || !next.data) throw new Error("extrato");
        items.push(...next.data.statement.items);
        const following = next.data.statement.nextCursor;
        if (following && following === cursor) throw new Error("extrato");
        cursor = following;
      }
      statements = items;
    }
  }

  return { venueName, branding, reports, statements };
}

export function buildSellerReportOutline(
  payload: SellerExportPayload,
  meta: { year: string; month: number | null; sections: SellerExportSection[]; generatedAt: string },
): ReportPdfOutline {
  const labels: Record<SellerExportSection, string> = {
    orcamentos: "Orçamentos",
    eventos: "Eventos",
    comissoes: "Comissões",
  };
  const sections: PdfSection[] = [];

  const budgets = payload.reports.orcamentos;
  if (budgets) {
    if (!budgets.data || budgets.tab !== "orcamentos") {
      sections.push({ title: "Orçamentos", blocks: [{ title: "Orçamentos", empty: activationMessage(budgets.status) }] });
    } else {
      const { indicated, approved, conversionRate, series, categories } = budgets.data;
      sections.push({
        title: "Orçamentos",
        blocks: [
          {
            title: "Indicadores de orçamento",
            kpis: [
              { label: "Orçamentos indicados", value: indicated.toLocaleString("pt-BR") },
              { label: "Orçamentos aprovados", value: approved.toLocaleString("pt-BR") },
              { label: "Taxa de conversão", value: conversionRate === null ? "—" : formatRate(conversionRate) },
            ],
          },
          trendBlock("Evolução dos orçamentos", budgets, series, [
            { key: "indicated", label: "Indicados", color: "#6d5ef5" },
            { key: "approved", label: "Aprovados", color: "#059669" },
          ]),
          categoryBlock(categories, "orçamentos"),
        ],
      });
    }
  }

  const events = payload.reports.eventos;
  if (events) {
    if (!events.data || events.tab !== "eventos") {
      sections.push({ title: "Eventos", blocks: [{ title: "Eventos", empty: activationMessage(events.status) }] });
    } else {
      const { confirmed, guestCount, categories, series, upcoming } = events.data;
      const [first, second] = categories;
      const top = !first ? "—" : first.count === second?.count ? "Categorias empatadas" : categoryLabel(first.category);
      sections.push({
        title: "Eventos",
        blocks: [
          {
            title: "Indicadores de evento",
            kpis: [
              { label: "Eventos confirmados", value: confirmed.toLocaleString("pt-BR") },
              { label: "Convidados previstos", value: guestCount.toLocaleString("pt-BR") },
              { label: "Categoria mais frequente", value: top },
            ],
          },
          trendBlock("Evolução dos eventos", events, series, [{ key: "confirmed", label: "Confirmados", color: "#6d5ef5" }]),
          categoryBlock(categories, "eventos"),
          {
            title: "Próximos eventos do período",
            empty: upcoming.length === 0 ? "Nenhum evento futuro neste período." : undefined,
            table: {
              head: ["Categoria", "Referência", "Data"],
              rows: upcoming.map((item) => [categoryLabel(item.category), item.reference.slice(0, 8), reportCivilLabel(item.date)]),
            },
          },
        ],
      });
    }
  }

  const commissions = payload.reports.comissoes;
  if (commissions) {
    if (!commissions.data || commissions.tab !== "comissoes") {
      sections.push({ title: "Comissões", blocks: [{ title: "Comissões", empty: activationMessage(commissions.status) }] });
    } else {
      const { generatedCents, netReceivedCents, currentPendingCents, balanceAsOf, series } = commissions.data;
      sections.push({
        title: "Comissões",
        blocks: [
          {
            title: "Indicadores de comissão",
            kpis: [
              { label: "Gerada no período", value: sellerMoney(generatedCents) },
              { label: "Recebida no período", value: sellerMoney(netReceivedCents) },
              { label: "Saldo atual a receber", value: sellerMoney(currentPendingCents) },
            ],
            notes: [`Posição em ${reportCivilLabel(balanceAsOf)}`, "Valor líquido de estornos"],
          },
          trendBlock("Evolução das comissões", commissions, series, [
            { key: "generatedCents", label: "Gerada", color: "#6d5ef5" },
            { key: "netReceivedCents", label: "Recebida líquida", color: "#059669" },
          ], true),
          {
            title: "Extrato de comissões",
            empty: payload.statements.length === 0 ? "Nenhum lançamento neste período." : undefined,
            table: {
              head: ["Tipo", "Categoria", "Data", "Referência", "Base", "Taxa", "Valor", "Situação"],
              rows: payload.statements.map((item) => [
                KIND_LABELS[item.kind],
                categoryLabel(item.category),
                reportCivilLabel(item.date),
                item.reference.slice(0, 8),
                sellerMoney(item.basisCents),
                formatRate(item.rateBps / 10000),
                sellerMoney(item.amountCents),
                STATUS_LABELS[item.status],
              ]),
            },
          },
        ],
      });
    }
  }

  return {
    origin: "vendedor",
    venueName: payload.venueName,
    period: exportPeriodLabel(meta.year, meta.month),
    year: meta.year,
    month: meta.month,
    sectionLabels: meta.sections.map((section) => labels[section]),
    generatedAt: meta.generatedAt,
    sections,
  };
}

export async function exportSellerReportsPdf(
  input: {
    access: SellerAccess;
    period: ReportPeriod;
    sections: SellerExportSection[];
  },
  deps?: SellerExportDeps,
) {
  const payload = await collectSellerReportExport(input, deps);
  const outline = buildSellerReportOutline(payload, {
    year: input.period.year,
    month: input.period.month,
    sections: input.sections,
    generatedAt: new Date().toLocaleString("pt-BR"),
  });
  const theme = await resolveReportThemeWithLogo(payload.branding);
  return renderReportPdf(outline, theme);
}
