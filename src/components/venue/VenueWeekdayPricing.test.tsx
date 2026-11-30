import { AxiosError } from "axios";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WeekdayPricing } from "@/types/venue";
import { VenueWeekdayPricing } from "./VenueWeekdayPricing";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/hooks/venue/queries/weekdayPricing", () => ({ useWeekdayPricing: query }));

const baseDay: WeekdayPricing["days"][number] = {
  isoWeekday: 1, closedEvents: 2, recordedQuotes: 5, matureQuotes: 3,
  convertedMatureQuotes: 1, conversionRate: 1 / 3, historicalClosedEvents: 12,
  historicalDates: 48, historicalEventsPerDate: 0.25, historicalIndex: 1,
  adjustmentPercent: 0, suggestedPriceInCents: 500000, unavailableReason: null,
};

const data: WeekdayPricing = {
  selectedPeriod: null,
  recommendationPeriod: { startDate: "2024-11-01", endDateExclusive: "2026-11-01" },
  denominatorBasis: "CALENDAR_DATES", conversionMaturityDays: 30, minimumHistoricalEvents: 24,
  minimumHistoricalDatesPerWeekday: 8, historicalClosedEvents: 36, pricingModel: "PER_DAY",
  basePriceInCents: 500000, currency: "BRL", days: [baseDay],
};

function render() {
  return renderToStaticMarkup(<VenueWeekdayPricing venueId="venue-a" userId="user-a" />);
}

afterEach(() => query.mockReset());

describe("VenueWeekdayPricing", () => {
  it("uses the reports visual pattern and explains the accumulated metrics and pricing window", () => {
    query.mockReturnValue({ data });
    const html = render();
    expect(query).toHaveBeenCalledWith("venue-a", "user-a");
    for (const content of ["rounded-2xl border bg-white p-5 shadow-sm",
      "Indicadores de todo o histórico da casa", "01/11/2024 a 31/10/2026",
      "1 de 3 orçamentos com 30 dias ou mais", "0,25 eventos por data de calendário", "0%", "5.000,00 por dia"]) {
      expect(html).toContain(content);
    }
  });

  it("shows zero records, missing conversion and an unavailable adjustment separately", () => {
    query.mockReturnValue({ data: { ...data, days: [{
      ...baseDay, closedEvents: 0, recordedQuotes: 0, conversionRate: null,
      adjustmentPercent: null, suggestedPriceInCents: null, unavailableReason: "INSUFFICIENT_HISTORY",
    }] } });
    const html = render();
    expect(html).toContain("Sem eventos fechados ou orçamentos registrados");
    expect(html).toContain("Nenhum orçamento com 30 dias ou mais");
    expect(html).toContain("Histórico insuficiente");
  });

  it("handles loading, shows a missing endpoint as an error and hides forbidden data", () => {
    query.mockReturnValueOnce({ isPending: true });
    const error = new AxiosError("Not found");
    error.response = { status: 404 } as NonNullable<AxiosError["response"]>;
    query.mockReturnValueOnce({ error, isError: true, refetch: vi.fn() });
    const forbidden = new AxiosError("Forbidden");
    forbidden.response = { status: 403 } as NonNullable<AxiosError["response"]>;
    query.mockReturnValueOnce({ error: forbidden, isError: true, data });
    expect(render()).toContain("Carregando Sugestão de preço");
    expect(render()).toContain("Tentar de novo");
    expect(render()).toBe("");
  });
});
