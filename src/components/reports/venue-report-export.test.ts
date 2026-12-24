import { describe, expect, it, vi } from "vitest";
import { buildReportModel } from "./report-metrics";
import { outlineText, renderReportPdf } from "./report-pdf";
import { reportExportFileName } from "./report-export";
import {
  buildVenueReportOutline,
  collectVenueReportExport,
  formatReportAverage,
  type VenueExportDeps,
} from "./venue-report-export";
import type { AnalysisData, CommercialAnalysisData } from "@/types/venue";

const months = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

function analysis(count: number, approved = false): AnalysisData {
  return {
    total: { count, total: count * 1000, guestNumber: count * 40 },
    approved: { count: approved ? count : Math.round(count / 4), total: count * 800, guestNumber: count * 30 },
    analysisEventsByMonth: months.map((month) => ({ month, count: approved ? 2 : 1, total: 2000, guestNumber: 80 })),
    analysisProposalByMonth: months.map((month) => ({ month, count: 4, total: 4000, guestNumber: 160 })),
    averageByMonth: months.map((month) => ({ month, proposals: 3, approved: 1, rate: 25 })),
  };
}

function deps(overrides: Partial<VenueExportDeps> = {}): VenueExportDeps {
  return {
    analysisByMonth: vi.fn(async ({ approved }) => ({ data: analysis(approved ? 24 : 48, !!approved) })) as VenueExportDeps["analysisByMonth"],
    trafficCount: vi.fn(async () => ({ data: { all: 3, sortedSources: [{ name: "instagram", count: 3 }], categories: [{ key: "WEDDING", count: 3, amount: 3000 }] } })) as VenueExportDeps["trafficCount"],
    occupancy: vi.fn(async () => ({
      data: {
        period: { kind: "month", year: 2026, month: 3 },
        bandHours: 2,
        cells: [{ weekday: 1, band: 9, events: 60, visits: 0, blocks: 0, total: 60 }],
        totals: { total: 60, events: 60, visits: 0, blocks: 0 },
        daysWithRecords: { total: 1, events: 1, visits: 0, blocks: 0 },
        occupancyRate: null,
        availability: { defined: false, openingHour: null, closingHour: null },
        discarded: 0,
      },
    })) as VenueExportDeps["occupancy"],
    leadTime: vi.fn(async () => ({
      data: {
        year: 2026, eventCategory: null, created: 4, considered: 4, excluded: 0, approved: 1, medianDays: 20,
        buckets: [{ key: "8-30", minDays: 8, maxDays: 30, total: 4, approved: 1, approvalRate: 0.25 }],
      },
    })) as VenueExportDeps["leadTime"],
    adherence: vi.fn(async () => ({ data: { year: 2026, eventCategory: null, approvedProposals: 2, services: [] } })) as VenueExportDeps["adherence"],
    profile: vi.fn(async () => ({
      data: { year: 2026, events: 2, guestBuckets: [{ key: "0-50", min: 0, max: 50, count: 2 }], categories: [], capacity: null },
    })) as VenueExportDeps["profile"],
    origin: vi.fn(async () => ({ data: { year: 2026, events: 2, cities: [{ label: "São Paulo", count: 2 }], states: [], neighborhoods: [] } })) as VenueExportDeps["origin"],
    visits: vi.fn(async () => ({
      data: {
        year: 2026,
        visits: { held: 1, upcoming: 0, unlinked: 0 },
        conversion: { considered: 1, approved: 1, rate: 1, closedBeforeVisit: 0 },
        comparison: { withVisit: { total: 1, approved: 1, rate: 1 }, withoutVisit: { total: 1, approved: 0, rate: 0 } },
        medianDays: 10,
      },
    })) as VenueExportDeps["visits"],
    ads: vi.fn(async () => ({
      data: { year: 2026, rows: [], total: { spent: 0, proposals: 0, events: 0, revenue: 0, costPerProposal: null, costPerEvent: null, roas: null } },
    })) as VenueExportDeps["ads"],
    expenses: vi.fn(async () => ({
      data: { total: { monthly: 100, annual: 1200, esporadic: 50 }, recurring: [{ name: "Luz", monthly: 100, annual: 1200 }], esporadic: [{ name: "Som", total: 50 }] },
    })) as VenueExportDeps["expenses"],
    commercialAnalysis: vi.fn(async ({ year, month }) => ({
      data: commercialSample(year, month ?? null),
    })) as VenueExportDeps["commercialAnalysis"],
    team: vi.fn(async (_filters, page) => ({
      availableServices: [{ serviceId: "s1", name: "Som" }],
      columns: [{ serviceId: "s1", name: "Som" }],
      period: { year: 2026, month: 3 },
      summary: { users: 21, peopleDays: 21, assignments: 21, services: 1 },
      weekdays: [1, 2, 3, 4, 5, 6, 0],
      rows: page === 1
        ? Array.from({ length: 20 }, (_, index) => ({ userId: `u${index}`, userName: `Pessoa ${index + 1}`, scheduledDays: 1, assignments: 1, serviceCounts: { s1: 1 } }))
        : [{ userId: "u20", userName: "Pessoa 21", scheduledDays: 1, assignments: 1, serviceCounts: { s1: 1 } }],
      pagination: { page, pageSize: 100, total: 21 },
    })) as VenueExportDeps["team"],
    ...overrides,
  };
}

function commercialSample(year: number, month: number | null): CommercialAnalysisData {
  return {
    year,
    month,
    population: "startDate",
    leadTimePopulation: "createdAt",
    summary: {
      proposals: 2,
      closed: 1,
      conversion: 0.5,
      quoteTicket: 2000,
      closedTicket: 3000,
      contractedRevenue: 3000,
      previous: { proposals: 1, closed: 1, conversion: 1, quoteTicket: 1500, closedTicket: 1500, contractedRevenue: 1500 },
    },
    capacity: { maxGuest: 120 },
    leadTimeExcluded: 1,
    discountNote: "O desconto é o valor vigente da proposta; o histórico completo não entra neste cruzamento.",
    dimensions: {
      category: [{
        key: "NONE", label: "Sem categoria", proposals: 2, proposalShare: 1, closed: 1, conversion: 0.5,
        quoteTicket: 2000, closedTicket: 3000, contractedRevenue: 3000, revenueShare: 1,
      }],
      channel: [{
        key: "INSTAGRAM", label: "Instagram", proposals: 2, proposalShare: 1, closed: 1, conversion: 0.5,
        quoteTicket: 2000, closedTicket: 3000, contractedRevenue: 3000, revenueShare: 1,
      }],
      weekday: [],
      guests: [],
      price: [],
      leadTime: [],
      discount: [],
      duration: [],
      services: [{
        key: "s1", label: "Som", proposals: 1, proposalShare: 0.5, closed: 1, conversion: 1,
        quoteTicket: 3000, closedTicket: 3000, contractedRevenue: 3000, revenueShare: 1, required: true,
      }],
    },
  };
}

const signal = new AbortController().signal;

describe("exportacao dos relatorios do espaco", () => {
  it("monta o PDF de marco com os mesmos KPIs da tela e a equipe completa, sem historico", async () => {
    const payload = await collectVenueReportExport({
      venueId: "v1", year: "2026", month: 3, sections: ["orcamento", "equipe"], canSeeTeam: true, teamServiceId: "s1", signal,
    }, deps());
    const outline = buildVenueReportOutline(payload, {
      venueName: "Espaço Jardim", year: "2026", month: 3, sections: ["orcamento", "equipe"], generatedAt: "23/12/2026 00:10",
    });
    const text = outlineText(outline);
    const model = buildReportModel(payload.budgets!.input);
    expect(text).toContain("Espaço Jardim");
    expect(text).toContain("Março de 2026");
    expect(text).toContain(model.kpis[0].value);
    expect(text).toContain("Pessoa 21");
    expect(text).toContain("Filtro de serviço: Som");
    expect(text).not.toContain("Histórico");
    expect(text).not.toContain("Últimas datas");
    const file = await renderReportPdf(outline);
    expect(file.fileName).toBe(reportExportFileName("espaco", "Espaço Jardim", "2026", 3));
    expect(file.blob.size).toBeGreaterThan(500);
    expect(outlineText(file.outline)).toBe(text);
    expect(formatReportAverage(126.33333333333333)).toBe("126,3");
    expect(text).not.toMatch(/\d+\.\d{4,}/);
  });

  it("pede ocupacao nas quatro visoes e nao chama o historico individual", async () => {
    const team = vi.fn(deps().team);
    const payload = await collectVenueReportExport({
      venueId: "v1", year: "2026", month: null, sections: ["evento"], canSeeTeam: false, signal,
    }, deps({ team }));
    const outline = buildVenueReportOutline(payload, {
      venueName: "Casa", year: "2026", month: null, sections: ["evento"], generatedAt: "agora",
    });
    const text = outlineText(outline);
    expect(text).toContain("Ocupação da agenda · Todos");
    expect(text).toContain("Ocupação da agenda · Eventos");
    expect(text).toContain("Ocupação da agenda · Visitas");
    expect(text).toContain("Ocupação da agenda · Bloqueios");
    expect(team).not.toHaveBeenCalled();
  });

  it("exporta a analise comercial do mes com KPIs, dimensoes e as mesmas taxas da aba", async () => {
    const commercialAnalysis = vi.fn(deps().commercialAnalysis);
    const payload = await collectVenueReportExport({
      venueId: "v1", year: "2026", month: 3, sections: ["analise-comercial"], canSeeTeam: false, signal,
    }, deps({ commercialAnalysis }));
    const outline = buildVenueReportOutline(payload, {
      venueName: "Casa", year: "2026", month: 3, sections: ["analise-comercial"], generatedAt: "agora",
    });
    const text = outlineText(outline);
    expect(commercialAnalysis).toHaveBeenCalledWith({ venueId: "v1", year: 2026, month: 3 });
    expect(text).toContain("Análise comercial");
    expect(text).toContain("Indicadores comerciais");
    expect(text).toContain("Receita contratada");
    expect(text).toContain("ano anterior: 1");
    expect(text).toContain("Sem categoria");
    expect(text).toContain("Canal informado pelo cliente");
    expect(text).toContain("A origem é o canal declarado no orçamento, não o investimento em anúncio.");
    expect(text).toContain("Obrigatório");
    expect(text).toContain("50%");
    expect(outline.sectionLabels).toEqual(["Análise comercial"]);
  });

  it("aborta quando a equipe e pedida sem permissao ou quando um bloco falha", async () => {
    await expect(collectVenueReportExport({
      venueId: "v1", year: "2026", month: 3, sections: ["equipe"], canSeeTeam: false, signal,
    }, deps())).rejects.toThrow();
    await expect(collectVenueReportExport({
      venueId: "v1", year: "2026", month: 3, sections: ["financeiro"], canSeeTeam: true, signal,
    }, deps({ ads: vi.fn(async () => { throw new Error("falhou"); }) as VenueExportDeps["ads"] }))).rejects.toThrow("falhou");
    await expect(collectVenueReportExport({
      venueId: "v1", year: "2026", month: 3, sections: ["analise-comercial"], canSeeTeam: true, signal,
    }, deps({ commercialAnalysis: vi.fn(async () => { throw new Error("comercial"); }) as VenueExportDeps["commercialAnalysis"] }))).rejects.toThrow("comercial");
  });
});
