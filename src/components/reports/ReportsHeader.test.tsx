import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportsHeader } from "./ReportsHeader";

function header(month: number | null, showTeam = false) {
  return renderToStaticMarkup(
    <ReportsHeader
      activeTab={showTeam ? "equipe" : "orcamentos"}
      showTeam={showTeam}
      onTabChange={() => undefined}
      selectedYear="2026"
      selectedMonth={month}
      onYearChange={() => undefined}
      onMonthChange={() => undefined}
      onSelectAnnual={() => undefined}
    />,
  );
}

describe("cabecalho dos relatorios", () => {
  it("mostra as tres abas, os doze meses e Anual marcado ao abrir", () => {
    const html = header(null);
    expect(html).toContain("ORÇAMENTOS");
    expect(html).toContain("EVENTO");
    expect(html).toContain("ANÁLISE COMERCIAL");
    expect(html).toContain("FINANCEIRO");
    expect(html).toContain("SIMULADORES");
    for (const month of ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]) {
      expect(html).toContain(`>${month}<`);
    }
    expect(html).toContain("Anual");
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toContain("Ano anterior");
  });

  it("marca o mes escolhido e solta Anual", () => {
    const html = header(3);
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain(">Mar<");
  });

  it("mostra a aba Equipe apenas quando habilitada", () => {
    expect(header(null)).not.toContain(">EQUIPE<");
    expect(header(null, true)).toMatch(/aria-selected="true"[^>]*>EQUIPE</);
  });

  it("mostra Exportar quando a acao e passada", () => {
    const html = renderToStaticMarkup(
      <ReportsHeader
        activeTab="orcamentos"
        onTabChange={() => undefined}
        selectedYear="2026"
        selectedMonth={null}
        onYearChange={() => undefined}
        onMonthChange={() => undefined}
        onSelectAnnual={() => undefined}
        exportAction={<button type="button">Exportar</button>}
      />,
    );
    expect(html).toContain("Exportar");
    expect(header(null)).not.toContain("Exportar");
  });

  it("a ocupacao usa o mes da pagina e nao tem select proprio", () => {
    const card = readFileSync(new URL("./OccupancyCard.tsx", import.meta.url), "utf8");
    const page = readFileSync(new URL("../../pages/VenueReports.tsx", import.meta.url), "utf8");
    expect(card).not.toContain("Ano inteiro");
    expect(card).not.toContain("Período da ocupação");
    expect(card).toContain("month ?? undefined");
    expect(page).toContain("withReportYear");
    expect(page).not.toContain("selectedMonth &&");
    expect(page).toContain("isLoadingVenue || isLoadingReports");
  });

  it("os blocos e o trafego recebem o mes da pagina", () => {
    const events = readFileSync(new URL("./EventsReport.tsx", import.meta.url), "utf8");
    const budgets = readFileSync(new URL("./BudgetsReport.tsx", import.meta.url), "utf8");
    const finance = readFileSync(new URL("./FinancialBalanceReport.tsx", import.meta.url), "utf8");
    const store = readFileSync(new URL("../../store/venueReportsStore.ts", import.meta.url), "utf8");
    expect(events).toContain("month: selectedMonth ?? undefined");
    expect(events).toContain("month={selectedMonth}");
    expect(budgets).toContain("month={selectedMonth}");
    expect(finance).toContain("month ? { month }");
    expect(store).toContain('month ?? "all"');
  });
});
