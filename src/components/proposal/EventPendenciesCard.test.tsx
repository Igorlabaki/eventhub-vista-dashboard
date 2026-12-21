import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { EventPendenciesCard } from "./EventPendenciesCard";

const { readPendencies } = vi.hoisted(() => ({ readPendencies: vi.fn() }));
vi.mock("@/lib/event-pendencies", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/event-pendencies")>(),
  useEventPendencies: readPendencies,
}));

function renderCard(permissions = new Set<string>()) {
  return renderToStaticMarkup(<MemoryRouter>
    <EventPendenciesCard venueId="venue" proposalId="proposal" dateEventId="date" permissions={permissions} />
  </MemoryRouter>);
}

describe("card de pendências", () => {
  it("mostra o progresso da lista, leva à aba correta e mantém o contexto da equipe", () => {
    readPendencies.mockReturnValue({ data: { dates: [{ dateEventId: "date", startDate: "2026-04-25T17:00:00.000Z", items: [
      { kind: "GUEST_LIST_INCOMPLETE", registered: 30, expected: 40, missing: 10 },
      { kind: "WORKERS_MISSING" },
      { kind: "SERVICE_TEAM_MISSING", serviceId: "photo", name: "Fotografia" },
    ] }] } });
    const markup = renderCard(new Set(["EDIT_VENUE_PROPOSALS"]));
    expect(markup).toContain("Faltam 10 convidados na lista");
    expect(markup).toContain("30 de 40 convidados previstos");
    expect(markup).toContain("attendance-list?tab=workers");
    expect(markup).toContain("preparacao/photo?dateEventId=date");
    expect(markup).toContain("Selecionar equipe");
    expect(renderCard()).toContain("Ver equipe");
  });

  it("remove todo o card quando a leitura deixa de retornar pendências", () => {
    readPendencies.mockReturnValue({ data: { dates: [] } });
    expect(renderCard()).toBe("");
  });

  it("mostra o contrato e o saldo com atalhos do mesmo orçamento", () => {
    readPendencies.mockReturnValue({ data: { dates: [{ dateEventId: "date", startDate: "2026-04-25T17:00:00.000Z", items: [
      { kind: "SIGNED_CONTRACT_MISSING" }, { kind: "PAYMENT_BALANCE_DUE", remainingCents: 75_000 },
    ] }] } });
    const markup = renderCard();
    expect(markup).toContain("Contrato assinado não registrado");
    expect(markup).toMatch(/Saldo a pagar de R\$\s750,00/);
    expect(markup).toContain('href="/proposal/proposal/documents"');
    expect(markup).toContain('href="/proposal/proposal/payment"');
    expect(markup).toContain('aria-label="2 pendências"');
  });
});
