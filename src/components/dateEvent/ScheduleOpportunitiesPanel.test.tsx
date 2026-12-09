import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { describe, expect, it } from "vitest";
import { scheduleOpportunityKey } from "@/lib/query-client";
import { createOpportunitySelection } from "@/lib/venue-schedule";
import { ScheduleOpportunitiesPanel } from "./ScheduleOpportunitiesPanel";

const date = "2026-12-12";
const pageItems = Array.from({ length: 5 }, (_, index) => ({
  proposalId: `id-${index}`,
  requestedStart: date + "T13:00:00.000Z",
  requestedEnd: date + "T19:00:00.000Z",
  eventCategory: "CORPORATE",
  type: "EVENT",
  guestNumber: 30,
  amountCents: 600_000,
  reasonCodes: ["EXACT_DATE", "RECENT_VISIT"],
  reviewCodes: [] as string[],
}));

function render({
  cursors = [null], nextCursor = null, availability = "free", items = pageItems, nearbyCursors, pending,
}: {
  cursors?: (string | null)[];
  nextCursor?: string | null;
  availability?: "free" | "unavailable";
  items?: typeof pageItems;
  nearbyCursors?: (string | null)[];
  pending?: "exact" | "nearby";
} = {}) {
  const client = new QueryClient();
  if (pending !== "exact") {
    client.setQueryData(
      [scheduleOpportunityKey, "user", "venue", date, "exact", cursors[cursors.length - 1], 0],
      { nextCursor, availability, items },
    );
  }
  const nearbyItems = [{
    ...pageItems[0], proposalId: "nearby-id", requestedStart: "2026-12-14T13:00:00.000Z",
    requestedEnd: "2026-12-14T19:00:00.000Z", reasonCodes: ["NEARBY_DATE"], reviewCodes: ["CONFIRM_FLEXIBILITY"],
  }];
  if (pending !== "nearby") {
    client.setQueryData(
      [scheduleOpportunityKey, "user", "venue", date, "nearby", nearbyCursors?.[nearbyCursors.length - 1] ?? null, 0],
      { nextCursor: null, availability: "free", items: nearbyItems },
    );
  }
  const selection = createOpportunitySelection(date, 0);
  selection.exact = { ...selection.exact, cursors };
  if (nearbyCursors) selection.nearby = { cursors: nearbyCursors, shown: [] };
  const html = renderToStaticMarkup(
    <StaticRouter location="/venue/venue/schedule">
      <QueryClientProvider client={client}>
        <ScheduleOpportunitiesPanel userId="user" venueId="venue" selection={selection} onChange={() => {}} />
      </QueryClientProvider>
    </StaticRouter>,
  );
  client.clear();
  return html;
}

describe("Ranking da Agenda", () => {
  it.each([
    { page: 1, cursors: [null] },
    { page: 2, cursors: [null, "next"] },
  ])(
    "mostra cinco linhas de skeleton ao carregar a página $page", ({ cursors }) => {
      const html = render({ cursors, pending: "exact" });
      expect(html.match(/<li\b/g)).toHaveLength(5);
      expect(html).toContain("animate-pulse");
      expect(html).toContain('<span class="sr-only">Carregando orçamentos…</span>');
      expect(html).not.toContain('href="/proposal/');
    },
  );

  it("mostra o skeleton de datas próximas junto dos resultados do dia", () => {
    const html = render({ nearbyCursors: [null], pending: "nearby" });
    expect(html.match(/<li\b/g)).toHaveLength(10);
    expect(html).toContain("animate-pulse");
    expect(html).toContain('href="/proposal/id-0"');
    expect(html).not.toContain('href="/proposal/nearby-id"');
  });

  it("mostra os cinco orçamentos, motivos e links internos na primeira página", () => {
    const html = render({ nextCursor: "next" });
    expect(html.match(/href="\/proposal\//g)).toHaveLength(5);
    expect(html).toContain('href="/proposal/id-0"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Visitou recentemente");
    expect(html).toContain("Incluir orçamentos de datas próximas");
    expect(html).toContain('role="switch" aria-checked="false"');
    expect(html).not.toContain("nearby-id");
    expect(html).toContain("Página 1");
    expect(html).toContain("Próxima");
  });

  it("mostra a página final parcial e distingue uma data indisponível de uma lista sem candidatos", () => {
    const lastPage = render({ cursors: [null, "next"], items: pageItems.slice(0, 2) });
    expect(lastPage.match(/href="\/proposal\//g)).toHaveLength(2);
    expect(lastPage).toContain("Página 2");
    expect(render({ items: [] })).toContain("Nenhum orçamento disponível para este dia.");
    expect(render({ availability: "unavailable", items: [] })).toContain("Esta data não está mais disponível.");
  });

  it("mantém os pedidos do dia ao incluir datas próximas e pagina as duas listas separadamente", () => {
    const html = render({ nextCursor: "exact-next", nearbyCursors: [null, "nearby-next"] });
    expect(html).toContain('role="switch" aria-checked="true"');
    expect(html).toContain("Datas próximas");
    expect(html).toContain("Confirmar nova data");
    expect(html).toContain("14/12 13:00–19:00");
    expect(html.indexOf('href="/proposal/id-0"')).toBeLessThan(html.indexOf('href="/proposal/nearby-id"'));
    expect(html).toContain("Página 1");
    expect(html).toContain("Página 2");
  });
});
