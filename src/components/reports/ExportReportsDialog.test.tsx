import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExportReportsForm } from "./ExportReportsDialog";
import { sellerExportSections, venueExportSections } from "./report-export";

function form(
  sections: { value: string; label: string }[],
  selected: string[],
  extras: { generating?: boolean; error?: string | null } = {},
) {
  return renderToStaticMarkup(
    <ExportReportsForm
      sections={sections}
      selected={selected}
      periodLabel="Março de 2026"
      generating={!!extras.generating}
      error={extras.error ?? null}
      onToggle={() => undefined}
      onToggleAll={() => undefined}
      onGenerate={() => undefined}
    />,
  );
}

describe("dialogo de exportacao dos relatorios", () => {
  it("lista as secoes do espaco e esconde Equipe sem permissao", () => {
    const withTeam = form(venueExportSections(true), []);
    const withoutTeam = form(venueExportSections(false), []);
    expect(withTeam).toContain("Financeiro");
    expect(withTeam).toContain("Orçamento");
    expect(withTeam).toContain("Evento");
    expect(withTeam).toContain("Análise comercial");
    expect(withTeam).toContain("Equipe");
    expect(withTeam).toContain("Todos");
    expect(withoutTeam).toContain("Análise comercial");
    expect(withoutTeam).not.toContain("Equipe");
  });

  it("lista as secoes do vendedor", () => {
    const html = form(sellerExportSections(), []);
    expect(html).toContain("Orçamentos");
    expect(html).toContain("Eventos");
    expect(html).toContain("Comissões");
    expect(html).not.toContain("Financeiro");
    expect(html).not.toContain("Equipe");
  });

  it("desabilita Gerar PDF sem secao marcada e mostra o periodo", () => {
    const html = form(venueExportSections(false), []);
    expect(html).toContain("Período: Março de 2026");
    expect(html).toContain("Gerar PDF");
    expect(html).toMatch(/disabled/);
  });

  it("libera Gerar PDF com uma secao e mostra nova tentativa no erro", () => {
    const ready = form(venueExportSections(false), ["financeiro"]);
    expect(ready).toContain("Gerar PDF");
    expect(ready).not.toMatch(/disabled=""/);
    const failed = form(venueExportSections(false), ["financeiro"], { error: "Não foi possível gerar o PDF. Tente de novo." });
    expect(failed).toContain("Tentar de novo");
    expect(failed).toContain("Não foi possível gerar o PDF. Tente de novo.");
  });
});
