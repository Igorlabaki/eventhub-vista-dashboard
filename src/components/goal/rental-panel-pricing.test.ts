import { describe, expect, it } from "vitest";
import { ProposalType } from "@/types/proposal";
import { RentalCategory } from "@/services/rental-categories.service";
import { toPanelPricing } from "./rental-panel-pricing";

function category(overrides: Partial<RentalCategory> = {}): RentalCategory {
  return {
    id: "cat",
    name: "Eventos",
    proposalType: ProposalType.EVENT,
    unit: "PER_PERSON",
    stay: false,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    rateCents: 15000,
    minimumCents: 800000,
    minimumMinutes: null,
    archivedAt: null,
    version: 1,
    publicEnabled: false,
    rules: [
      { kind: "SURCHARGE", title: "Fim de ano", amount: 20, startDay: "01/12", endDay: "31/12", affectedDays: null },
      { kind: "DISCOUNT", title: "Segunda", amount: 10, startDay: null, endDay: null, affectedDays: "monday" },
      { kind: "MINIMUM", title: "Dezembro", amount: 500000, startDay: "01/12", endDay: "31/12", affectedDays: null },
    ],
    ...overrides,
  };
}

describe("preco da categoria no painel", () => {
  it("mostra preco, piso e regras da categoria escolhida", () => {
    const panel = toPanelPricing(category(), { unit: "PER_DAY", rateCents: 100 });
    expect(panel.price).toEqual({ label: "Preço por Pessoa", value: 150 });
    expect(panel.minimumPrice).toBe(8000);
    expect(panel.surcharges).toHaveLength(1);
    expect(panel.discounts[0]?.fee).toBe(10);
    expect(panel.periods[0]?.price).toBe(5000);
  });

  it("usa o preco atual quando a categoria esta vinculada a ele", () => {
    const panel = toPanelPricing(category({ usesCurrentPricing: true, rateCents: 1 }), { unit: "PER_DAY", rateCents: 25000 });
    expect(panel.price).toEqual({ label: "Preço por Diária", value: 250 });
    expect(panel.surcharges).toHaveLength(1);
  });

  it("trata preco zerado e piso ausente como vazio", () => {
    const panel = toPanelPricing(category({ rateCents: 0, minimumCents: null, rules: [] }), { unit: "PER_PERSON", rateCents: 100 });
    expect(panel.price).toBeNull();
    expect(panel.minimumPrice).toBeNull();
    expect(panel.surcharges).toHaveLength(0);
  });
});
