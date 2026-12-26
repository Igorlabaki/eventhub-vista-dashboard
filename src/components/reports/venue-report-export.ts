import { expenseService } from "@/services/expenseService";
import { getTeamReport, type TeamReportData } from "@/services/team-report.service";
import { venueService } from "@/services/venue.service";
import type { ExpenseAnalysis } from "@/types/expense";
import type {
  AdsReportData,
  AnalysisData,
  EventOriginData,
  EventProfileData,
  LeadTimeData,
  OccupancyData,
  OccupancyKey,
  ServiceAdherenceData,
  TrafficData,
  VisitStudyData,
  CommercialAnalysisData,
  CommercialDimension,
  CommercialSegment,
} from "@/types/venue";
import {
  LEAD_TIME_LABELS,
  GUEST_BUCKET_LABELS,
  OCCUPANCY_VIEWS,
  adsChannelLabel,
  bandLabel,
  capacityIndicator,
  categoryLabel,
  coverageLabel,
  formatDays,
  formatRate,
  formatCommercialRate,
  formatRoas,
  occupancyGrid,
  occupancySummary,
  reportSpanLabel,
} from "./report-blocks";
import { alignMonths, averageMonths, buildReportModel, REPORT_MONTHS, type ReportInput } from "./report-metrics";
import { buildFinanceModel, type FinanceInput } from "./finance-metrics";
import { formatCurrency } from "@/lib/utils";
import type { VenueExportSection } from "./report-export";
import { exportPeriodLabel } from "./report-export";
import type { PdfBlock, PdfSection, ReportPdfOutline } from "./report-pdf";
import { renderReportPdf } from "./report-pdf";
import {
  brandingFromVenue,
  resolveReportThemeWithLogo,
  type VenueBranding,
} from "./report-theme";

const WEEKDAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

export function formatReportAverage(value: number) {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}
const ORIGIN_COLORS = ["#6d5ef5", "#E94F4A", "#3ED6C5", "#3A6DF0", "#A259F7", "#FFD600", "#F75C9C", "#f59e0b"];

export type VenueExportPayload = {
  budgets?: { input: ReportInput; leadTime: LeadTimeData };
  events?: {
    input: ReportInput;
    occupancy: OccupancyData;
    adherence: ServiceAdherenceData;
    profile: EventProfileData;
    visits: VisitStudyData;
    origin: EventOriginData;
  };
  finance?: { input: FinanceInput; ads: AdsReportData };
  commercial?: CommercialAnalysisData;
  team?: TeamReportData & { serviceName?: string };
};

export type VenueExportDeps = {
  analysisByMonth: typeof venueService.getVenueAnalysisByMonth;
  trafficCount: typeof venueService.getVenueTrafficCount;
  occupancy: typeof venueService.getReportOccupancy;
  leadTime: typeof venueService.getReportLeadTime;
  adherence: typeof venueService.getReportServiceAdherence;
  profile: typeof venueService.getReportEventProfile;
  origin: typeof venueService.getReportEventOrigin;
  visits: typeof venueService.getReportVisitStudy;
  ads: typeof venueService.getReportAds;
  commercialAnalysis: typeof venueService.getReportCommercialAnalysis;
  expenses: typeof expenseService.analysis;
  team: typeof getTeamReport;
};

const defaultDeps: VenueExportDeps = {
  analysisByMonth: venueService.getVenueAnalysisByMonth.bind(venueService),
  trafficCount: venueService.getVenueTrafficCount.bind(venueService),
  occupancy: venueService.getReportOccupancy.bind(venueService),
  leadTime: venueService.getReportLeadTime.bind(venueService),
  adherence: venueService.getReportServiceAdherence.bind(venueService),
  profile: venueService.getReportEventProfile.bind(venueService),
  origin: venueService.getReportEventOrigin.bind(venueService),
  visits: venueService.getReportVisitStudy.bind(venueService),
  ads: venueService.getReportAds.bind(venueService),
  commercialAnalysis: venueService.getReportCommercialAnalysis.bind(venueService),
  expenses: expenseService.analysis.bind(expenseService),
  team: getTeamReport,
};

function monthParam(month: number | null) {
  return month ?? undefined;
}

function expenseTotal(expenses: ExpenseAnalysis, month: number | null) {
  return month
    ? (expenses.total.monthly || 0) + (expenses.total.esporadic || 0)
    : (expenses.total.annual || 0) + (expenses.total.esporadic || 0);
}

function financeComposition(expenses: ExpenseAnalysis, month: number | null) {
  return [
    ...expenses.recurring
      .filter((item) => (month ? item.monthly : item.annual) > 0)
      .map((item) => ({ name: item.name, value: month ? item.monthly : item.annual })),
    ...expenses.esporadic
      .filter((item) => item.total > 0)
      .map((item) => ({ name: item.name, value: item.total })),
  ];
}

async function collectTeam(
  deps: VenueExportDeps,
  venueId: string,
  year: number,
  month: number | null,
  serviceId: string | undefined,
  signal: AbortSignal,
) {
  const rows: TeamReportData["rows"] = [];
  let page = 1;
  let report: TeamReportData | null = null;
  do {
    const current = await deps.team({ venueId, year, month: monthParam(month), serviceId }, page, signal, 100);
    if (page > 1 && current.rows.length === 0 && rows.length < current.pagination.total) {
      throw new Error("equipe incompleta");
    }
    rows.push(...current.rows);
    report = current;
    page += 1;
  } while (report && rows.length < report.pagination.total);
  if (!report) throw new Error("equipe incompleta");
  const serviceName = serviceId
    ? report.availableServices.find((service) => service.serviceId === serviceId)?.name
    : undefined;
  return { ...report, rows, serviceName };
}

export async function collectVenueReportExport(
  input: {
    venueId: string;
    year: string;
    month: number | null;
    sections: VenueExportSection[];
    canSeeTeam: boolean;
    teamServiceId?: string;
    signal: AbortSignal;
  },
  deps: VenueExportDeps = defaultDeps,
): Promise<VenueExportPayload> {
  const yearNumber = Number(input.year);
  const previousYear = String(yearNumber - 1);
  const month = monthParam(input.month);
  const payload: VenueExportPayload = {};
  const needsBudgets = input.sections.includes("orcamento") || input.sections.includes("evento");
  const needsEvents = input.sections.includes("orcamento") || input.sections.includes("evento") || input.sections.includes("financeiro");

  const [budgets, events, previousBudgets, previousEvents] = await Promise.all([
    needsBudgets || needsEvents
      ? deps.analysisByMonth({ venueId: input.venueId, year: input.year, average: true }).then((response) => response.data)
      : Promise.resolve(null),
    needsEvents
      ? deps.analysisByMonth({ venueId: input.venueId, year: input.year, approved: true }).then((response) => response.data)
      : Promise.resolve(null),
    needsBudgets || needsEvents
      ? deps.analysisByMonth({ venueId: input.venueId, year: previousYear }).then((response) => response.data)
      : Promise.resolve(null),
    needsEvents
      ? deps.analysisByMonth({ venueId: input.venueId, year: previousYear, approved: true }).then((response) => response.data)
      : Promise.resolve(null),
  ]);

  if (input.sections.includes("orcamento")) {
    if (!budgets || !events) throw new Error("orcamento");
    const [traffic, leadTime] = await Promise.all([
      deps.trafficCount({ venueId: input.venueId, year: input.year, month }).then((response) => response.data),
      deps.leadTime({ venueId: input.venueId, year: yearNumber, month }).then((response) => response.data),
    ]);
    payload.budgets = {
      leadTime,
      input: budgetInput(input.year, previousYear, input.month, budgets, events, previousBudgets, traffic),
    };
  }

  if (input.sections.includes("evento")) {
    if (!budgets || !events) throw new Error("evento");
    const [traffic, occupancy, adherence, profile, visits, origin] = await Promise.all([
      deps.trafficCount({ venueId: input.venueId, year: input.year, approved: true, month }).then((response) => response.data),
      deps.occupancy({ venueId: input.venueId, year: yearNumber, month }).then((response) => response.data),
      deps.adherence({ venueId: input.venueId, year: yearNumber, month }).then((response) => response.data),
      deps.profile({ venueId: input.venueId, year: yearNumber, month }).then((response) => response.data),
      deps.visits({ venueId: input.venueId, year: yearNumber, month }).then((response) => response.data),
      deps.origin({ venueId: input.venueId, year: yearNumber, month }).then((response) => response.data),
    ]);
    payload.events = {
      occupancy,
      adherence,
      profile,
      visits,
      origin,
      input: eventInput(input.year, previousYear, input.month, budgets, events, previousBudgets, previousEvents, traffic),
    };
  }

  if (input.sections.includes("financeiro")) {
    if (!events) throw new Error("financeiro");
    const [currentExpenses, previousExpenses, ads] = await Promise.all([
      deps.expenses({ venueId: input.venueId, year: input.year, ...(input.month ? { month: input.month } : {}) }).then((response) => response.data),
      deps.expenses({ venueId: input.venueId, year: previousYear, ...(input.month ? { month: input.month } : {}) }).then((response) => response.data),
      deps.ads({ venueId: input.venueId, year: yearNumber, month }).then((response) => response.data),
    ]);
    const previousRevenueMonths = previousEvents ? alignMonths(previousEvents.analysisEventsByMonth, "total") : null;
    const monthIndex = input.month ? input.month - 1 : -1;
    payload.finance = {
      ads,
      input: {
        year: input.year,
        previousYear,
        month: input.month,
        revenue: events.approved?.total || 0,
        revenueMonths: alignMonths(events.analysisEventsByMonth, "total"),
        recurringMonthly: currentExpenses.total.monthly || 0,
        recurringAnnual: currentExpenses.total.annual || 0,
        sporadicTotal: currentExpenses.total.esporadic || 0,
        composition: financeComposition(currentExpenses, input.month),
        previous: previousEvents && previousExpenses
          ? {
              revenue: monthIndex < 0 ? (previousEvents.approved?.total || 0) : (previousRevenueMonths?.[monthIndex] || 0),
              expenses: expenseTotal(previousExpenses, input.month),
            }
          : null,
      },
    };
  }

  if (input.sections.includes("analise-comercial")) {
    payload.commercial = await deps.commercialAnalysis({
      venueId: input.venueId,
      year: yearNumber,
      month,
    }).then((response) => response.data);
  }

  if (input.sections.includes("equipe")) {
    if (!input.canSeeTeam) throw new Error("equipe");
    payload.team = await collectTeam(deps, input.venueId, yearNumber, input.month, input.teamServiceId, input.signal);
  }

  return payload;
}

const COMMERCIAL_DIMENSIONS: { value: CommercialDimension; label: string }[] = [
  { value: "category", label: "Categoria" },
  { value: "channel", label: "Canal" },
  { value: "weekday", label: "Dia da semana" },
  { value: "guests", label: "Convidados" },
  { value: "price", label: "Preço" },
  { value: "leadTime", label: "Antecedência" },
  { value: "discount", label: "Desconto" },
  { value: "duration", label: "Duração" },
  { value: "services", label: "Serviços" },
];

function commercialMoney(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return formatCurrency(value);
}

function commercialSubtitle(dimension: CommercialDimension, data: CommercialAnalysisData, span: string) {
  if (dimension === "channel") return `Canal informado pelo cliente · orçamentos com data do evento em ${span}`;
  if (dimension === "leadTime") {
    const extra = data.leadTimeExcluded > 0 ? ` · ${data.leadTimeExcluded} fora por evento anterior ao pedido` : "";
    return `Antecedência pela data de criação em São Paulo · pedidos criados em ${span}${extra}`;
  }
  if (dimension === "discount") return data.discountNote;
  if (dimension === "services") return `Serviços presentes no orçamento · um pedido pode entrar em várias linhas · ${span}`;
  return `Orçamentos e aprovações pela data prevista do evento em ${span}`;
}

function commercialNotes(dimension: CommercialDimension, data: CommercialAnalysisData) {
  const notes: string[] = [];
  if (dimension === "channel") notes.push("A origem é o canal declarado no orçamento, não o investimento em anúncio.");
  if (dimension === "guests" && data.capacity) notes.push(`Capacidade cadastrada: ${data.capacity.maxGuest} convidados.`);
  if (dimension === "leadTime" && data.leadTimeExcluded > 0) {
    notes.push(`${data.leadTimeExcluded} ${data.leadTimeExcluded === 1 ? "orçamento ficou" : "orçamentos ficaram"} fora do cálculo porque a data do evento é anterior à data do pedido.`);
  }
  if (dimension === "services") notes.push("Um orçamento pode entrar em várias linhas.");
  return notes.length > 0 ? notes : undefined;
}

function commercialRow(row: CommercialSegment, dimension: CommercialDimension) {
  const cells = [
    row.label,
    String(row.proposals),
    String(row.closed),
    formatCommercialRate(row.conversion),
    commercialMoney(row.quoteTicket),
    commercialMoney(row.closedTicket),
    commercialMoney(row.contractedRevenue),
  ];
  if (dimension === "services") cells.push(row.required ? "Obrigatório" : "Opcional");
  return cells;
}

function commercialBlocks(data: CommercialAnalysisData, year: string, month: number | null): PdfBlock[] {
  const span = reportSpanLabel(Number(year), month);
  const previous = data.summary.previous;
  const emptyPeriod = data.summary.proposals === 0 && COMMERCIAL_DIMENSIONS.every((item) => (data.dimensions[item.value] ?? []).length === 0);
  const blocks: PdfBlock[] = [
    {
      title: "Indicadores comerciais",
      subtitle: `Orçamentos e aprovações pela data prevista do evento em ${span}`,
      empty: emptyPeriod ? "Nenhum registro neste periodo." : undefined,
      kpis: [
        { label: "Orçamentos", value: String(data.summary.proposals), delta: previous ? `ano anterior: ${previous.proposals}` : undefined },
        { label: "Propostas aprovadas", value: String(data.summary.closed), delta: previous ? `ano anterior: ${previous.closed}` : undefined },
        { label: "Conversão", value: formatCommercialRate(data.summary.conversion), delta: previous ? `ano anterior: ${formatCommercialRate(previous.conversion)}` : undefined },
        { label: "Ticket dos orçamentos", value: commercialMoney(data.summary.quoteTicket) },
        { label: "Ticket aprovado", value: commercialMoney(data.summary.closedTicket) },
        { label: "Receita contratada", value: commercialMoney(data.summary.contractedRevenue), delta: previous ? `ano anterior: ${commercialMoney(previous.contractedRevenue)}` : undefined },
      ],
    },
  ];

  for (const dimension of COMMERCIAL_DIMENSIONS) {
    const rows = data.dimensions[dimension.value] ?? [];
    const head = ["Segmento", "Orçamentos", "Fechados", "Conversão", "Ticket orçamento", "Ticket fechado", "Receita"];
    if (dimension.value === "services") head.push("Tipo");
    blocks.push({
      title: dimension.label,
      subtitle: commercialSubtitle(dimension.value, data, span),
      empty: rows.length === 0 ? "Nenhum registro neste periodo." : undefined,
      chart: rows.length === 0 ? undefined : {
        kind: "hbars",
        items: rows.map((row) => ({
          name: row.label,
          value: row.proposals,
          color: "#6d5ef5",
          caption: `${row.proposals} · ${formatCommercialRate(row.conversion)}`,
        })),
      },
      table: rows.length === 0 ? undefined : {
        head,
        rows: rows.map((row) => commercialRow(row, dimension.value)),
      },
      notes: commercialNotes(dimension.value, data),
    });
  }

  return blocks;
}

function budgetInput(
  year: string,
  previousYear: string,
  month: number | null,
  budgets: AnalysisData,
  events: AnalysisData,
  previousBudgets: AnalysisData | null,
  traffic: TrafficData,
): ReportInput {
  return {
    kind: "orcamentos",
    year,
    previousYear,
    current: {
      count: budgets.total.count,
      amount: budgets.total.total,
      guests: budgets.total.guestNumber,
      approved: events.total.count,
      proposals: budgets.total.count,
    },
    previous: previousBudgets ? {
      count: previousBudgets.total.count,
      amount: previousBudgets.total.total,
      guests: previousBudgets.total.guestNumber,
      approved: previousBudgets.approved.count,
      proposals: previousBudgets.total.count,
    } : null,
    countMonths: alignMonths(budgets.analysisProposalByMonth, "count"),
    amountMonths: alignMonths(budgets.analysisProposalByMonth, "total"),
    guestMonths: alignMonths(budgets.analysisProposalByMonth, "guestNumber"),
    approvedMonths: alignMonths(events.analysisEventsByMonth, "count"),
    proposalMonths: alignMonths(budgets.analysisProposalByMonth, "count"),
    traffic: traffic.sortedSources,
    categories: traffic.categories,
    previousMonths: previousBudgets ? {
      count: alignMonths(previousBudgets.analysisProposalByMonth, "count"),
      approved: alignMonths(previousBudgets.analysisEventsByMonth, "count"),
      proposals: alignMonths(previousBudgets.analysisProposalByMonth, "count"),
      amount: alignMonths(previousBudgets.analysisProposalByMonth, "total"),
      guests: alignMonths(previousBudgets.analysisProposalByMonth, "guestNumber"),
    } : null,
    averageMonths: averageMonths(budgets.averageByMonth, "proposals"),
    month,
  };
}

function eventInput(
  year: string,
  previousYear: string,
  month: number | null,
  budgets: AnalysisData,
  events: AnalysisData,
  previousBudgets: AnalysisData | null,
  previousEvents: AnalysisData | null,
  traffic: TrafficData,
): ReportInput {
  return {
    kind: "eventos",
    year,
    previousYear,
    current: {
      count: events.total.count,
      amount: events.total.total,
      guests: events.total.guestNumber,
      approved: events.total.count,
      proposals: budgets.total.count,
    },
    previous: previousEvents && previousBudgets ? {
      count: previousEvents.total.count,
      amount: previousEvents.total.total,
      guests: previousEvents.total.guestNumber,
      approved: previousEvents.total.count,
      proposals: previousBudgets.total.count,
    } : null,
    countMonths: alignMonths(events.analysisEventsByMonth, "count"),
    amountMonths: alignMonths(events.analysisEventsByMonth, "total"),
    guestMonths: alignMonths(events.analysisEventsByMonth, "guestNumber"),
    approvedMonths: alignMonths(events.analysisEventsByMonth, "count"),
    proposalMonths: alignMonths(budgets.analysisProposalByMonth, "count"),
    traffic: traffic.sortedSources,
    categories: traffic.categories,
    previousMonths: previousEvents && previousBudgets ? {
      count: alignMonths(previousEvents.analysisEventsByMonth, "count"),
      approved: alignMonths(previousEvents.analysisEventsByMonth, "count"),
      proposals: alignMonths(previousBudgets.analysisProposalByMonth, "count"),
      amount: alignMonths(previousEvents.analysisEventsByMonth, "total"),
      guests: alignMonths(previousEvents.analysisEventsByMonth, "guestNumber"),
    } : null,
    averageMonths: averageMonths(budgets.averageByMonth, "approved"),
    month,
  };
}

function reportBlocks(kind: "orcamentos" | "eventos", input: ReportInput): PdfBlock[] {
  const model = buildReportModel({ ...input, kind });
  const empty = model.kpis[0]?.value === "0" && model.categoriesTotal === 0;
  return [
    {
      title: kind === "orcamentos" ? "Indicadores de orçamento" : "Indicadores de evento",
      kpis: model.kpis.map((kpi) => ({ label: kpi.label, value: kpi.value, delta: kpi.delta.text })),
    },
    {
      title: model.chartTitle,
      subtitle: model.chartSubtitle,
      chart: {
        kind: "combo",
        labels: [...REPORT_MONTHS],
        bars: { name: model.quantityToggle, color: "#6d5ef5", values: model.quantitySeries },
        lines: [
          ...(model.previousQuantitySeries ? [{ name: model.previousLabel, color: "#94a3b8", values: model.previousQuantitySeries }] : []),
          ...(model.averageQuantitySeries ? [{ name: "Média dos anos", color: "#94a3b8", values: model.averageQuantitySeries, dashed: true }] : []),
        ],
      },
      table: {
        head: ["Mês", model.quantityToggle, "Conversão", model.previousLabel, "Média dos anos"],
        rows: REPORT_MONTHS.map((month, index) => [
          month,
          String(model.quantitySeries[index] || 0),
          model.conversionSeries[index] == null ? "indisponível" : `${model.conversionSeries[index].toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`,
          model.previousQuantitySeries ? String(model.previousQuantitySeries[index] || 0) : "—",
          model.averageQuantitySeries ? formatReportAverage(model.averageQuantitySeries[index] || 0) : "—",
        ]),
      },
    },
    {
      title: "Origem dos leads",
      subtitle: model.leadsSubtitle,
      empty: model.traffic.every((item) => item.value === 0) ? "Nenhum registro neste período." : undefined,
      chart: {
        kind: "hbars",
        items: model.traffic.filter((item) => item.value > 0).map((item) => ({
          name: item.name,
          value: item.value,
          color: item.color,
          caption: `${item.value} · ${item.percent}%`,
        })),
      },
      table: {
        head: ["Canal", "Quantidade", "%"],
        rows: model.traffic.map((item) => [item.name, String(item.value), `${item.percent}%`]),
      },
    },
    {
      title: "Principais insights",
      subtitle: model.insightsSubtitle,
      table: {
        head: ["Destaque", "Valor"],
        rows: [
          ["Melhor mês", model.bestMonth ?? "—"],
          [model.participationLabel, model.participation ?? "—"],
          ["Principal canal", model.topChannel ?? "—"],
          ["Canal social líder", model.socialLeader ?? "—"],
        ],
      },
    },
    {
      title: "Categorias dos eventos",
      subtitle: model.categoriesSubtitle,
      empty: empty || model.categoriesTotal === 0 ? "Nenhum registro neste ano." : undefined,
      chart: {
        kind: "donut",
        slices: model.categories.map((slice) => ({ name: slice.name, value: slice.value, color: slice.color })),
      },
      table: {
        head: ["Categoria", "Quantidade", "%", "Valor"],
        rows: model.categories.map((slice) => [
          slice.name,
          String(slice.value),
          `${slice.percent}%`,
          formatCurrency(slice.amount),
        ]),
      },
    },
  ];
}

function occupancyBlocks(data: OccupancyData): PdfBlock[] {
  return OCCUPANCY_VIEWS.map((view) => {
    const summary = occupancySummary(data, view.key as OccupancyKey);
    const grid = occupancyGrid(data.cells, view.key as OccupancyKey, data.bandHours);
    const bands = grid[0]?.cells ?? [];
    return {
      title: `Ocupação da agenda · ${view.label}`,
      subtitle: "Horas ocupadas por dia da semana e faixa de horário",
      empty: summary.empty ? "Nenhum registro neste periodo." : undefined,
      kpis: [
        { label: "Horas ocupadas", value: summary.hours },
        { label: "Dias com registro", value: String(summary.days) },
      ],
      chart: {
        kind: "heatmap" as const,
        columns: bands.map((cell) => `${bandLabel(cell.band, data.bandHours).split("–")[0]}h`),
        rows: grid.map((row) => ({ label: row.label, values: row.cells.map((cell) => cell.minutes) })),
      },
      table: {
        head: ["Dia", ...bands.map((cell) => bandLabel(cell.band, data.bandHours))],
        rows: grid.map((row) => [row.name, ...row.cells.map((cell) => `${(cell.minutes / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`)]),
      },
      notes: ["Taxa de ocupação indisponível: os dias de funcionamento do espaço não estão definidos."],
    };
  });
}

export function buildVenueReportOutline(
  payload: VenueExportPayload,
  meta: { venueName: string; year: string; month: number | null; sections: VenueExportSection[]; generatedAt: string },
): ReportPdfOutline {
  const labels: Record<VenueExportSection, string> = {
    financeiro: "Financeiro",
    orcamento: "Orçamento",
    evento: "Evento",
    "analise-comercial": "Análise comercial",
    equipe: "Equipe",
  };
  const sections: PdfSection[] = [];

  if (payload.budgets) {
    const lead = payload.budgets.leadTime;
    sections.push({
      title: "Orçamento",
      blocks: [
        ...reportBlocks("orcamentos", payload.budgets.input),
        {
          title: "Antecedência dos pedidos",
          subtitle: `Dias entre o pedido e a data do evento · orçamentos criados em ${reportSpanLabel(Number(meta.year), meta.month)}`,
          empty: lead.created === 0 ? "Nenhum registro neste periodo." : undefined,
          kpis: [
            { label: "Mediana de antecedência", value: formatDays(lead.medianDays) },
            { label: "Orçamentos considerados", value: `${lead.considered} de ${lead.created}` },
          ],
          chart: {
            kind: "hbars",
            items: lead.buckets.map((bucket) => ({
              name: LEAD_TIME_LABELS[bucket.key],
              value: bucket.total,
              color: "#6d5ef5",
              caption: `${bucket.total} · ${bucket.approved} aprovados`,
            })),
          },
          table: {
            head: ["Faixa", "Total", "Aprovados", "Taxa"],
            rows: lead.buckets.map((bucket) => [
              LEAD_TIME_LABELS[bucket.key],
              String(bucket.total),
              String(bucket.approved),
              formatRate(bucket.approvalRate),
            ]),
          },
          notes: lead.excluded > 0
            ? [`${lead.excluded} ${lead.excluded === 1 ? "orçamento ficou" : "orçamentos ficaram"} fora do cálculo porque a data do evento é anterior à data do pedido.`]
            : undefined,
        },
      ],
    });
  }

  if (payload.events) {
    const { adherence, profile, visits, origin } = payload.events;
    const capacity = capacityIndicator(profile.capacity);
    sections.push({
      title: "Evento",
      blocks: [
        ...reportBlocks("eventos", payload.events.input),
        ...occupancyBlocks(payload.events.occupancy),
        {
          title: "Aderência dos serviços adicionais",
          subtitle: `Serviços nos ${adherence.approvedProposals} orçamentos aprovados de ${reportSpanLabel(Number(meta.year), meta.month)}`,
          empty: adherence.services.length === 0 ? "Nenhum registro neste periodo." : undefined,
          chart: {
            kind: "hbars",
            items: adherence.services.map((service) => ({
              name: service.name,
              value: service.proposals,
              color: "#6d5ef5",
              caption: formatRate(service.adherence),
            })),
          },
          table: {
            head: ["Serviço", "Adesão", "Orçamentos", "Valor", "Cobertura"],
            rows: adherence.services.map((service) => [
              service.name,
              formatRate(service.adherence),
              `${service.proposals} de ${adherence.approvedProposals}`,
              service.amountSum !== null ? formatCurrency(service.amountSum) : "—",
              coverageLabel(service.linesWithAmount, service.linesTotal),
            ]),
          },
        },
        {
          title: "Porte e perfil dos eventos",
          empty: profile.events === 0 ? "Nenhum registro neste periodo." : undefined,
          kpis: [
            { label: "Eventos aprovados", value: String(profile.events) },
            { label: "80% ou mais da capacidade", value: capacity.atLeast80 },
            { label: "Acima da capacidade", value: capacity.above100 },
          ],
          notes: [capacity.detail],
          table: {
            head: ["Faixa de convidados", "Eventos"],
            rows: profile.guestBuckets.map((bucket) => [GUEST_BUCKET_LABELS[bucket.key], String(bucket.count)]),
          },
        },
        {
          title: "Categorias do porte",
          table: {
            head: ["Categoria", "Eventos"],
            rows: profile.categories.map((item) => [categoryLabel(item.eventCategory), String(item.count)]),
          },
        },
        {
          title: "Estudo de visitas",
          empty: visits.visits.held + visits.visits.upcoming + visits.visits.unlinked === 0
            && visits.comparison.withVisit.total === 0
            && visits.comparison.withoutVisit.total === 0
            ? "Nenhum registro neste periodo."
            : undefined,
          kpis: [
            { label: "Conversão após visita", value: formatRate(visits.conversion.rate) },
            { label: "Mediana até o fechamento", value: formatDays(visits.medianDays) },
            { label: "Visitas realizadas", value: String(visits.visits.held) },
            { label: "Visitas futuras", value: String(visits.visits.upcoming) },
          ],
          table: {
            head: ["Grupo", "Taxa", "Aprovados", "Total"],
            rows: [
              ["Com visita", formatRate(visits.comparison.withVisit.rate), String(visits.comparison.withVisit.approved), String(visits.comparison.withVisit.total)],
              ["Sem visita", formatRate(visits.comparison.withoutVisit.rate), String(visits.comparison.withoutVisit.approved), String(visits.comparison.withoutVisit.total)],
            ],
          },
          notes: [`${visits.conversion.approved} de ${visits.conversion.considered} fecharam`, `${visits.visits.unlinked} visitas sem orçamento`],
        },
        {
          title: "De onde vêm os eventos",
          empty: origin.events === 0 ? "Nenhum registro neste periodo." : undefined,
          chart: {
            kind: "donut",
            slices: origin.cities.map((place, index) => ({
              name: place.label,
              value: place.count,
              color: ORIGIN_COLORS[index % ORIGIN_COLORS.length],
            })),
          },
          table: {
            head: ["Recorte", "Local", "Eventos"],
            rows: [
              ...origin.cities.map((place) => ["Cidade", place.label, String(place.count)]),
              ...origin.states.map((place) => ["Estado", place.label, String(place.count)]),
              ...origin.neighborhoods.slice(0, 5).map((place) => ["Bairro", place.label, String(place.count)]),
            ],
          },
        },
      ],
    });
  }

  if (payload.commercial) {
    sections.push({
      title: "Análise comercial",
      blocks: commercialBlocks(payload.commercial, meta.year, meta.month),
    });
  }

  if (payload.finance) {
    const model = buildFinanceModel(payload.finance.input);
    const ads = payload.finance.ads;
    sections.push({
      title: "Financeiro",
      blocks: [
        {
          title: "Indicadores financeiros",
          subtitle: "Receita de propostas aprovadas pela data do evento, independentemente do pagamento.",
          kpis: model.kpis.map((kpi) => ({ label: kpi.label, value: kpi.value, delta: kpi.delta.text })),
        },
        {
          title: model.chartTitle,
          subtitle: model.chartSubtitle,
          chart: {
            kind: "bars",
            labels: [...REPORT_MONTHS],
            series: [
              { name: "Receita", color: "#6d5ef5", values: model.revenueMonths },
              { name: "Despesa", color: "#E94F4A", values: model.expenseMonths },
            ],
          },
          table: {
            head: ["Mês", "Receita", "Recorrentes", "Margem"],
            rows: REPORT_MONTHS.map((month, index) => [
              month,
              formatCurrency(model.revenueMonths[index] || 0),
              formatCurrency(model.expenseMonths[index] || 0),
              model.marginMonths[index] == null ? "—" : `${model.marginMonths[index].toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`,
            ]),
          },
        },
        {
          title: "Composição das despesas",
          subtitle: model.compositionSubtitle,
          empty: model.compositionEmpty ? "Nenhuma despesa cadastrada" : undefined,
          chart: {
            kind: "hbars",
            items: model.composition.map((item) => ({
              name: item.name,
              value: item.value,
              color: item.color,
              caption: formatCurrency(item.value),
            })),
          },
          table: {
            head: ["Despesa", "Valor", "%"],
            rows: model.composition.map((item) => [item.name, formatCurrency(item.value), `${item.percent}%`]),
          },
        },
        {
          title: "Principais insights",
          subtitle: model.insightsSubtitle,
          table: {
            head: ["Destaque", "Valor"],
            rows: [
              ["Maior despesa", model.largest ?? "—"],
              ["Despesa mensal", model.monthlyExpense],
              ["Esporádicas", model.sporadicExpense],
              ["Margem estimada", model.marginLabel],
            ],
          },
        },
        {
          title: "Investimento em anúncios",
          empty: ads.total.spent === 0
            ? "Nenhum investimento em anúncios neste ano. Cadastre as despesas de Publicidade com o canal para ver o retorno por rede."
            : undefined,
          table: {
            head: ["Canal", "Investido", "Orçamentos", "Custo/orçamento", "Eventos", "Custo/evento", "Retorno"],
            rows: [
              ...ads.rows.map((row) => [
                adsChannelLabel(row.channel),
                formatCurrency(row.spent),
                String(row.proposals),
                row.costPerProposal === null ? "—" : formatCurrency(row.costPerProposal),
                String(row.events),
                row.costPerEvent === null ? "—" : formatCurrency(row.costPerEvent),
                formatRoas(row.roas),
              ]),
              [
                "Total",
                formatCurrency(ads.total.spent),
                String(ads.total.proposals),
                ads.total.costPerProposal === null ? "—" : formatCurrency(ads.total.costPerProposal),
                String(ads.total.events),
                ads.total.costPerEvent === null ? "—" : formatCurrency(ads.total.costPerEvent),
                formatRoas(ads.total.roas),
              ],
            ],
          },
        },
      ],
    });
  }

  if (payload.team) {
    const team = payload.team;
    sections.push({
      title: "Equipe",
      blocks: [
        {
          title: "Resumo da equipe",
          subtitle: team.serviceName ? `Filtro de serviço: ${team.serviceName}` : "Todos os serviços",
          empty: team.summary.users === 0 ? "Nenhuma escala confirmada para os filtros selecionados." : undefined,
          kpis: [
            { label: "Usuários escalados", value: team.summary.users.toLocaleString("pt-BR") },
            { label: "Dias-pessoa", value: team.summary.peopleDays.toLocaleString("pt-BR") },
            { label: "Alocações", value: team.summary.assignments.toLocaleString("pt-BR") },
            { label: "Serviços", value: team.summary.services.toLocaleString("pt-BR") },
          ],
        },
        {
          title: "Usuários por serviço",
          subtitle: "Escalas confirmadas em datas já passadas",
          table: {
            head: ["Usuário", "Dias escalados", "Alocações", ...team.columns.map((column) => column.name)],
            rows: team.rows.map((user) => [
              user.userName,
              String(user.scheduledDays),
              String(user.assignments),
              ...team.columns.map((column) => String(user.serviceCounts[column.serviceId] || "—")),
            ]),
          },
          notes: ["Cada data conta uma vez por usuário."],
        },
        {
          title: "Alocações por dia da semana",
          chart: {
            kind: "bars",
            labels: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"],
            series: [{ name: "Alocações", color: "#6d5ef5", values: team.weekdays }],
          },
          table: {
            head: ["Dia", "Alocações"],
            rows: WEEKDAYS.map((day, index) => [day, String(team.weekdays[index] || 0)]),
          },
        },
      ],
    });
  }

  return {
    origin: "espaco",
    venueName: meta.venueName,
    period: exportPeriodLabel(meta.year, meta.month),
    year: meta.year,
    month: meta.month,
    sectionLabels: meta.sections.map((section) => labels[section]),
    generatedAt: meta.generatedAt,
    sections,
  };
}

export async function exportVenueReportsPdf(
  input: {
    venueId: string;
    venueName: string;
    year: string;
    month: number | null;
    sections: VenueExportSection[];
    canSeeTeam: boolean;
    teamServiceId?: string;
    branding?: VenueBranding;
  },
  deps?: VenueExportDeps,
) {
  const controller = new AbortController();
  const payload = await collectVenueReportExport({ ...input, signal: controller.signal }, deps);
  const outline = buildVenueReportOutline(payload, {
    venueName: input.venueName,
    year: input.year,
    month: input.month,
    sections: input.sections,
    generatedAt: new Date().toLocaleString("pt-BR"),
  });
  const theme = await resolveReportThemeWithLogo(input.branding ?? brandingFromVenue({ name: input.venueName }));
  return renderReportPdf(outline, theme);
}
