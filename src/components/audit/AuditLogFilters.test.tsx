import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuditLogFilters, auditCalendarDay, auditRequestFilters } from "./AuditLogFilters";

describe("filtros da lista de Logs", () => {
  it("preserva o dia no fuso do painel e descarta o cursor de um link antigo", () => {
    expect(auditCalendarDay(new Date("2026-12-20T02:30:00Z"))).toBe("2026-12-19");
    const params = auditRequestFilters(new URLSearchParams("from=2026-12-01&untilDay=2026-12-19&category=TASKS&cursor=old"));
    expect(Object.fromEntries(params)).toEqual({ fromDay: "2026-12-01", untilDay: "2026-12-19", category: "TASKS" });
  });

  it("mantém filtros adicionais recolhidos e sinaliza os que estão ativos", () => {
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <AuditLogFilters path="/audit-events" scopeKey="test" categories={{ TASKS: "Tarefas" }}
          actions={{}} origins={{ PANEL: "Painel" }} results={{}} query={new URLSearchParams("origin=PANEL")}
          onChange={() => undefined} />
      </QueryClientProvider>,
    );
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).toContain('id="audit-advanced-filters" hidden=""');
    expect(markup).toContain("Mais filtros (1)");
    expect(markup).not.toContain("ID do usuário");
  });
});
