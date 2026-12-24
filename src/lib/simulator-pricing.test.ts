import { describe, expect, it } from "vitest";
import { pricingLabels, projectPricing } from "./simulator-pricing";

const ticket = {
  base: "ticket" as const,
  currentPrice: 2000,
  currentEvents: 10,
  projectedEvents: 10,
  changePercent: 0.1,
  variableCost: 400,
  fixedCosts: 8000,
  targetMargin: 0.3,
  totalCost: 12000,
};

describe("projectPricing", () => {
  it("aplica +10% e −20% sobre o preço atual", () => {
    expect(projectPricing(ticket).newPrice).toBeCloseTo(2200);
    expect(projectPricing({ ...ticket, changePercent: -0.2 }).newPrice).toBeCloseTo(1600);
  });

  it("usa teto nos eventos para manter a receita", () => {
    const data = projectPricing({ ...ticket, changePercent: 0.1 });
    expect(data.currentRevenue).toBe(20000);
    expect(data.eventsToKeepRevenue).toBe(10);
    const down = projectPricing({ ...ticket, changePercent: -0.2 });
    expect(down.eventsToKeepRevenue).toBe(13);
  });

  it("não divide por preço zero e não devolve NaN", () => {
    const data = projectPricing({ ...ticket, currentPrice: 0, changePercent: 0.1 });
    expect(data.newPrice).toBe(0);
    expect(data.eventsToKeepRevenue).toBeNull();
    expect(JSON.stringify(data)).not.toMatch(/NaN|Infinity/);
  });

  it("marca equilíbrio inviável quando a contribuição é ≤ 0", () => {
    const data = projectPricing({ ...ticket, variableCost: 2200 });
    expect(data.contribution).toBe(0);
    expect(data.breakEvenViable).toBe(false);
    expect(data.breakEvenEvents).toBeNull();
  });

  it("recusa preço para margem de 100%", () => {
    const data = projectPricing({ ...ticket, targetMargin: 1 });
    expect(data.priceForMargin).toBeNull();
    expect(data.priceForMarginRefused).toMatch(/100%/);
  });

  it("monta a grade de sensibilidade com texto além da cor", () => {
    const data = projectPricing(ticket);
    expect(data.sensitivity.length).toBe(25);
    expect(data.sensitivity.some((cell) => cell.vsReference === "equal")).toBe(true);
    expect(data.sensitivity.every((cell) => cell.label.length > 0)).toBe(true);
    expect(data.highlights.length).toBeGreaterThan(0);
    expect(data.highlights.join(" ")).not.toMatch(/melhor cenário|recomendado/i);
  });

  it("distingue rótulo de locação e de ticket", () => {
    expect(pricingLabels("ticket")).toEqual({
      priceLabel: "Ticket contratado",
      revenueLabel: "Receita contratada total",
    });
    expect(pricingLabels("rental")).toEqual({
      priceLabel: "Locação média",
      revenueLabel: "Receita de locação",
    });
    expect(projectPricing({ ...ticket, base: "rental" }).revenueLabel).toBe("Receita de locação");
  });
});
