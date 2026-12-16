import { describe, expect, it } from "vitest";
import { centsToReaisLabel, reaisTextToCents } from "./rental-reais";

describe("reais da categoria de locação", () => {
  it("mostra 300 e 1200 como no modal", () => {
    expect(centsToReaisLabel(30000)).toBe("300,00");
    expect(centsToReaisLabel(120000)).toBe("1.200,00");
  });

  it("devolve os mesmos centavos do campo numérico antigo", () => {
    expect(reaisTextToCents("300")).toBe(30000);
    expect(reaisTextToCents("300,00")).toBe(30000);
    expect(reaisTextToCents("1.200,00")).toBe(120000);
    expect(reaisTextToCents("300.50")).toBe(30050);
    expect(reaisTextToCents("0")).toBe(0);
    expect(reaisTextToCents("0,01")).toBe(1);
    expect(reaisTextToCents("")).toBeNull();
  });
});
