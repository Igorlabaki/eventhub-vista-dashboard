import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CommercialAnalysisData } from "@/types/venue";
import { CommercialAnalysisReport, CommercialAnalysisView } from "./CommercialAnalysisReport";
import { ReportsHeader } from "./ReportsHeader";

const emptyDimensions = {
  category: [],
  channel: [],
  weekday: [],
  guests: [],
  price: [],
  leadTime: [],
  discount: [],
  duration: [],
  services: [],
};

function sample(partial: Partial<CommercialAnalysisData> = {}): CommercialAnalysisData {
  return {
    year: 2026,
    month: 3,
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
      ...emptyDimensions,
      category: [{
        key: "NONE",
        label: "Sem categoria",
        proposals: 2,
        proposalShare: 1,
        closed: 1,
        conversion: 0.5,
        quoteTicket: 2000,
        closedTicket: 3000,
        contractedRevenue: 3000,
        revenueShare: 1,
      }],
      channel: [{
        key: "INSTAGRAM",
        label: "Instagram",
        proposals: 2,
        proposalShare: 1,
        closed: 1,
        conversion: 0.5,
        quoteTicket: 2000,
        closedTicket: 3000,
        contractedRevenue: 3000,
        revenueShare: 1,
      }],
    },
    ...partial,
  };
}

describe("aba análise comercial", () => {
  it("aparece no cabeçalho de Relatórios", () => {
    const html = renderToStaticMarkup(
      <ReportsHeader
        activeTab="analise-comercial"
        onTabChange={() => undefined}
        selectedYear="2026"
        selectedMonth={3}
        onYearChange={() => undefined}
        onMonthChange={() => undefined}
        onSelectAnnual={() => undefined}
      />,
    );
    expect(html).toContain("ANÁLISE COMERCIAL");
    expect(html).toContain("SIMULADORES");
  });

  it("mostra KPIs, troca de dimensão e origem declarada", () => {
    const html = renderToStaticMarkup(
      <CommercialAnalysisView
        data={sample()}
        isLoading={false}
        error={null}
        onRetry={() => undefined}
        year={2026}
        month={3}
        dimension="channel"
        onDimensionChange={() => undefined}
      />,
    );
    expect(html).toContain("Orçamentos");
    expect(html).toContain("Receita contratada");
    expect(html).toContain("Canal");
    expect(html).toContain("Instagram");
    expect(html).toContain("canal declarado");
    expect(html).toContain("50%");
  });

  it("usa o mês na chave da consulta", () => {
    const client = new QueryClient();
    client.setQueryData(["venueReportBlock", "commercial-analysis", "space", 2026, 3], { data: sample() });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <CommercialAnalysisReport venueId="space" year={2026} month={3} />
      </QueryClientProvider>,
    );
    expect(html).toContain("Sem categoria");
    expect(html).toContain("Março de 2026");
  });

  it("mostra vazio e erro com nova tentativa", () => {
    const empty = renderToStaticMarkup(
      <CommercialAnalysisView
        data={sample({ summary: { proposals: 0, closed: 0, conversion: null, quoteTicket: null, closedTicket: null, contractedRevenue: 0, previous: null }, dimensions: emptyDimensions })}
        isLoading={false}
        error={null}
        onRetry={() => undefined}
        year={2026}
        month={null}
        dimension="category"
        onDimensionChange={() => undefined}
      />,
    );
    expect(empty).toContain("Nenhum registro neste periodo.");

    const failed = renderToStaticMarkup(
      <CommercialAnalysisView
        data={undefined}
        isLoading={false}
        error={new Error("falhou")}
        onRetry={() => undefined}
        year={2026}
        month={null}
        dimension="category"
        onDimensionChange={() => undefined}
      />,
    );
    expect(failed).toContain("Tentar de novo");
  });
});
