import { describe, expect, it } from "vitest";
import type { RentalPricing } from "@/types/proposal";
import { rentalPriceLabel } from "./rental-pricing";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function price(partial: Partial<RentalPricing> & Pick<RentalPricing, "quantity" | "subtotalCents">): RentalPricing {
  return {
    version: 1,
    categoryId: "cat",
    name: "Eventos",
    unit: "PER_PERSON",
    stay: false,
    rateCents: 10000,
    adjustments: [],
    minimumCents: null,
    ...partial,
  };
}

describe("rentalPriceLabel", () => {
  it("mostra o preco que fecha a linha, nao o de tabela", () => {
    expect(rentalPriceLabel(price({ quantity: 60, subtotalCents: 450000 }))).toBe(`60 × ${brl.format(75)} por pessoa`);
  });

  it("sem ajuste a frase segue o preco de tabela", () => {
    expect(rentalPriceLabel(price({ quantity: 60, subtotalCents: 600000 }))).toBe(`60 × ${brl.format(100)} por pessoa`);
  });

  it("locacao negociada nao ganha multiplicacao", () => {
    expect(rentalPriceLabel(price({ quantity: 60, subtotalCents: 450000, negotiated: true }))).toBe("Locação negociada");
  });

  it("sem preco de tabela devolve o nome", () => {
    expect(rentalPriceLabel(price({ quantity: 60, subtotalCents: 450000, rateCents: null }))).toBe("Eventos");
  });

  it("quantidade zero nao divide", () => {
    expect(rentalPriceLabel(price({ quantity: 0, subtotalCents: 0 }))).toBe("Eventos");
  });

  it("por hora continua em horas", () => {
    expect(rentalPriceLabel(price({
      unit: "PER_HOUR",
      quantity: 270,
      rateCents: 35000,
      subtotalCents: 157500,
    }))).toBe(`4,5 h × ${brl.format(350)} por hora`);
  });

  it("piso que nao fecha em centavos nao inventa unitario", () => {
    expect(rentalPriceLabel(price({
      quantity: 3,
      rateCents: 10000,
      subtotalCents: 250000,
      minimumCents: 250000,
    }))).toBe("Eventos");
  });

  it("piso que fecha em centavos usa o valor da linha", () => {
    expect(rentalPriceLabel(price({
      quantity: 10,
      rateCents: 10000,
      subtotalCents: 250000,
      minimumCents: 250000,
    }))).toBe(`10 × ${brl.format(250)} por pessoa`);
  });
});
