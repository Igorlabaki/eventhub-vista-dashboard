import { describe, expect, it } from "vitest";
import { amountRangeCommit, parseAmountInput } from "./budget-amount-range";

describe("faixa de valor do orcamento", () => {
  it("vazio nao filtra e nao usa zero", () => {
    expect(parseAmountInput("")).toEqual({ invalid: false });
    expect(parseAmountInput("   ")).toEqual({ invalid: false });
    expect(amountRangeCommit("", "")).toEqual({ minAmount: undefined, maxAmount: undefined, error: null });
  });

  it("le reais com virgula ou milhar", () => {
    expect(parseAmountInput("2.500,00").amount).toBe(2500);
    expect(parseAmountInput("10.5").amount).toBe(10.5);
    expect(parseAmountInput("R$ 1.234").amount).toBe(1234);
  });

  it("recusa texto e negativo", () => {
    expect(parseAmountInput("abc").invalid).toBe(true);
    expect(parseAmountInput("-1").invalid).toBe(true);
  });

  it("minimo acima do maximo nao vira consulta", () => {
    expect(amountRangeCommit("5000", "100")).toEqual({ error: "O mínimo está acima do máximo." });
  });

  it("um lado vazio omite so esse lado", () => {
    expect(amountRangeCommit("", "2500")).toEqual({ minAmount: undefined, maxAmount: 2500, error: null });
    expect(amountRangeCommit("100", "")).toEqual({ minAmount: 100, maxAmount: undefined, error: null });
  });
});