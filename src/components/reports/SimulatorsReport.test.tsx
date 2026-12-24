import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SimulatorBaselineData } from "@/types/venue";
import { ReportsHeader } from "./ReportsHeader";
import { PricingSimulatorView, pricingParamsFromBaseline } from "./PricingSimulator";
import { GrowthSimulatorView, growthParamsFromBaseline } from "./GrowthSimulator";

function sample(partial: Partial<SimulatorBaselineData> = {}): SimulatorBaselineData {
  return {
    period: {
      kind: "year",
      label: "2026",
      gte: "2026-01-01T00:00:00.000Z",
      lt: "2027-01-01T00:00:00.000Z",
      months: 12,
      incomplete: false,
    },
    history: {
      proposals: 10,
      closed: 10,
      conversion: 1,
      closedTicket: 2000,
      quoteTicket: 2000,
      contractedRevenue: 20000,
      rentalTicket: 1500,
      monthlyProposals: Array(12).fill(1),
      monthlyClosed: Array(12).fill(1),
      monthlyRevenue: Array(12).fill(1000),
    },
    expenses: { total: 8000, recurring: 6000, sporadic: 2000 },
    capacity: { maxGuest: 120 },
    eventCapacity: null,
    prices: null,
    warnings: ["PRICES_OMITTED"],
    ...partial,
  };
}

describe("aba simuladores", () => {
  it("mostra SIMULADORES e mantém as outras abas", () => {
    const html = renderToStaticMarkup(
      <ReportsHeader
        activeTab="simuladores"
        onTabChange={() => undefined}
        selectedYear="2026"
        selectedMonth={null}
        onYearChange={() => undefined}
        onMonthChange={() => undefined}
        onSelectAnnual={() => undefined}
      />,
    );
    expect(html).toContain("SIMULADORES");
    expect(html).toContain("ORÇAMENTOS");
    expect(html).toContain("EVENTO");
    expect(html).toContain("ANÁLISE COMERCIAL");
    expect(html).toContain("FINANCEIRO");
  });

  it("omite preço de tabela sem permissão", () => {
    const html = renderToStaticMarkup(<PricingSimulatorView data={sample()} />);
    expect(html).not.toContain("Preço de tabela");
    expect(html).toContain("Ticket contratado");
    expect(html).toContain("Receita contratada total");
  });

  it("atualiza eventos para manter receita com +10%", () => {
    const data = sample();
    const html = renderToStaticMarkup(
      <PricingSimulatorView data={data} params={{ ...pricingParamsFromBaseline(data), changePercent: 0.1 }} />,
    );
    expect(html).toContain("Eventos para manter receita");
    expect(html).toContain(">10<");
    expect(html).toContain("Novo preço");
  });

  it("preserva parâmetros ao alternar as ferramentas", () => {
    const data = sample();
    const growth = { ...growthParamsFromBaseline(data), proposals: 18 };
    const pricing = { ...pricingParamsFromBaseline(data), changePercent: 0.1 };
    const growthHtml = renderToStaticMarkup(<GrowthSimulatorView data={data} params={growth} />);
    const pricingHtml = renderToStaticMarkup(<PricingSimulatorView data={data} params={pricing} />);
    expect(growthHtml).toContain('value="18"');
    expect(pricingHtml).toContain("10%");
    const page = readFileSync(new URL("./SimulatorsReport.tsx", import.meta.url), "utf8");
    expect(page).toContain("growthParams");
    expect(page).toContain("pricingParams");
    expect(page).toContain("onParamsChange={setGrowthParams}");
    expect(page).toContain("onParamsChange={setPricingParams}");
  });

  it("não chama escrita e não cria item na sidebar", () => {
    const files = [
      "./SimulatorsReport.tsx",
      "./GrowthSimulator.tsx",
      "./PricingSimulator.tsx",
      "../../pages/VenueReports.tsx",
      "../sidebar/sidebar-nav-model.ts",
    ].map((path) => readFileSync(new URL(path, import.meta.url), "utf8")).join("\n");
    expect(files).not.toMatch(/api\.(post|put|patch|delete)/);
    expect(files).not.toContain("SIMULADORES");
    const sidebar = readFileSync(new URL("../sidebar/sidebar-nav-model.ts", import.meta.url), "utf8");
    expect(sidebar).not.toContain("Simuladores");
    const page = readFileSync(new URL("../../pages/VenueReports.tsx", import.meta.url), "utf8");
    expect(page).toContain("simuladores");
    expect(page).toContain("SimulatorsReport");
  });
});
