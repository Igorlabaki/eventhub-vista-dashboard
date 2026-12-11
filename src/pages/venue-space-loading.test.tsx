import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useVenueStore } from "@/store/venueStore";

vi.mock("@/components/DashboardLayout", () => ({
  DashboardLayout: ({ title, children }: { title?: string; children: ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

import VenueEvents from "./VenueEvents";
import VenueBudgets from "./VenueBudgets";

describe("espera do espaço nas listas", () => {
  beforeEach(() => {
    useVenueStore.setState({ selectedVenue: null });
  });

  it("mostra a tabela em skeleton dentro do painel", () => {
    const events = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/venue/v1/events"]}><VenueEvents /></MemoryRouter>,
    );
    const budgets = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/venue/v1/budgets"]}><VenueBudgets /></MemoryRouter>,
    );
    expect(events).toContain(">Eventos<");
    expect(budgets).toContain(">Orçamentos<");
    expect(events).toContain("animate-pulse");
    expect(budgets).toContain("animate-pulse");
    expect(events).toContain("sr-only");
    expect(events).not.toContain("py-16 text-center");
    expect(budgets).not.toContain("py-16 text-center");
  });
});
