import { describe, expect, it } from "vitest";
import { initialReportPeriod, withReportYear } from "./report-period";

describe("periodo dos relatorios", () => {
  it("abre em Anual no ano corrente", () => {
    expect(initialReportPeriod(new Date(2026, 2, 11))).toEqual({ year: "2026", month: null });
  });

  it("trocar o ano nao limpa o mes", () => {
    expect(withReportYear({ year: "2026", month: 3 }, "2025")).toEqual({ year: "2025", month: 3 });
    expect(withReportYear({ year: "2026", month: null }, "2027")).toEqual({ year: "2027", month: null });
  });
});
