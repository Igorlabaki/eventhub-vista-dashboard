import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TeamReport } from "./TeamReport";

const filters = { venueId: "space", year: 2026, month: 12 };
const service = { serviceId: "reception", name: "Recepção" };

function renderReport(empty = false) {
  const client = new QueryClient();
  client.setQueryData(["team-report", "viewer", filters, 1], {
    availableServices: [service],
    columns: empty ? [] : [service],
    period: { year: 2026, month: 12 },
    summary: empty ? { users: 0, peopleDays: 0, assignments: 0, services: 0 } : { users: 1, peopleDays: 1, assignments: 2, services: 1 },
    weekdays: [0, 0, 0, 0, 0, empty ? 0 : 2, 0],
    rows: empty ? [] : [{ userId: "ana", userName: "Ana", scheduledDays: 1, assignments: 2, serviceCounts: { reception: 2 } }],
    pagination: { page: 1, pageSize: 20, total: empty ? 0 : 1 },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <TeamReport {...filters} viewerId="viewer" onServiceChange={() => undefined} />
    </QueryClientProvider>,
  );
}

describe("relatório de equipe", () => {
  it("renderiza totais, filtro, matriz com seleção por teclado, dias da semana e estado inicial do histórico", () => {
    const html = renderReport();
    expect(html).toContain("Dias-pessoa");
    expect(html).toContain("Filtrar por serviço");
    expect(html).toContain("Dias escalados");
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("Ana");
    expect(html).toContain("Recepção");
    expect(html).toContain("Sábado, 2 alocações");
    expect(html).toContain("Segunda, 0 alocações");
    expect(html).toContain("Selecione um usuário");
  });

  it("informa quando o recorte não tem escalas e mantém o filtro disponível", () => {
    const html = renderReport(true);
    expect(html).toContain("Nenhuma escala confirmada para os filtros selecionados.");
    expect(html).toContain("Todos os serviços");
    expect(html).not.toContain("Página anterior");
  });
});
