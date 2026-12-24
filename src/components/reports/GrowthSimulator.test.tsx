import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SimulatorBaselineData } from "@/types/venue";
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
      closed: 4,
      conversion: 0.4,
      closedTicket: 2000,
      quoteTicket: 1500,
      contractedRevenue: 8000,
      rentalTicket: 1500,
      monthlyProposals: Array(12).fill(1),
      monthlyClosed: Array(12).fill(0),
      monthlyRevenue: Array(12).fill(0),
    },
    expenses: { total: 1200, recurring: 1000, sporadic: 200 },
    capacity: { maxGuest: 120 },
    eventCapacity: null,
    prices: null,
    warnings: ["PRICES_OMITTED"],
    ...partial,
  };
}

describe("simulador de crescimento", () => {
  it("mostra a base histórica", () => {
    const html = renderToStaticMarkup(<GrowthSimulatorView data={sample()} />);
    expect(html).toContain("Orçamentos da base");
    expect(html).toContain("10");
    expect(html).toContain("Ticket dos fechados");
    expect(html).toContain("Receita contratada");
    expect(html).toContain("Resultado estimado");
    expect(html).not.toContain("lucro líquido");
  });

  it("avisa período incompleto", () => {
    const html = renderToStaticMarkup(
      <GrowthSimulatorView data={sample({ warnings: ["INCOMPLETE_PERIOD", "PRICES_OMITTED"], period: { ...sample().period, incomplete: true } })} />,
    );
    expect(html).toContain("Período incompleto");
  });

  it("altera o card quando a conversão muda", () => {
    const base = sample();
    const low = renderToStaticMarkup(
      <GrowthSimulatorView data={base} params={{ ...growthParamsFromBaseline(base), conversion: 0.2 }} />,
    );
    const high = renderToStaticMarkup(
      <GrowthSimulatorView data={base} params={{ ...growthParamsFromBaseline(base), conversion: 0.8 }} />,
    );
    expect(low).toContain("Eventos projetados");
    expect(low).toContain(">2<");
    expect(high).toContain(">8<");
  });

  it("avisa capacidade excedida", () => {
    const base = sample();
    const html = renderToStaticMarkup(
      <GrowthSimulatorView
        data={base}
        params={{ ...growthParamsFromBaseline(base), conversion: 0.9, eventCapacity: 5 }}
      />,
    );
    expect(html).toContain("Capacidade excedida");
    expect(html).toContain("eventos realizáveis");
  });

  it("mostra restaurar e volta à base", () => {
    const html = renderToStaticMarkup(<GrowthSimulatorView data={sample()} />);
    expect(html).toContain("Restaurar");
    expect(growthParamsFromBaseline(sample()).proposals).toBe(10);
    expect(growthParamsFromBaseline(sample()).conversion).toBe(0.4);
  });

  it("abre preenchimento manual sem histórico", () => {
    const html = renderToStaticMarkup(
      <GrowthSimulatorView
        data={sample({
          history: { ...sample().history, proposals: 0, closed: 0, conversion: null, closedTicket: null, contractedRevenue: 0 },
          warnings: ["NO_HISTORY", "NO_EXPENSES", "PRICES_OMITTED"],
        })}
      />,
    );
    expect(html).toContain("Sem histórico neste recorte");
    expect(html).toContain("não inventa valor");
    expect(html).toContain("indisponível");
  });
});
