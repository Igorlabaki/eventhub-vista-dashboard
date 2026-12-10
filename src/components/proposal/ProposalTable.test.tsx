import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Proposal } from "@/types/proposal";
import { ProposalTable } from "./ProposalTable";

const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const proposal = {
  id: "p1",
  completeClientName: "Duska Pereira",
  startDate: "2026-11-28T18:00:00.000Z",
  createdAt: "2026-11-03T15:00:00.000Z",
  totalAmount: 4276,
  status: "FECHADO",
} as unknown as Proposal;

const createdLabel = new Date("2026-11-03T15:00:00.000Z").toLocaleDateString("pt-BR");

function markup(props: Partial<Parameters<typeof ProposalTable>[0]> = {}) {
  return renderToStaticMarkup(
    <ProposalTable
      proposals={[proposal]}
      isLoading={false}
      monthNames={monthNames}
      selectedMonth={10}
      selectedYear={2026}
      sortBy="startDate"
      sortDir="asc"
      onSort={() => {}}
      {...props}
    />,
  );
}

describe("tabela da listagem", () => {
  it("orcamentos mostra valor, status e a data de criacao ao lado da data do evento", () => {
    const html = markup();
    expect(html).toContain("Valor Total");
    expect(html).toContain("4.276,00");
    expect(html).toContain("Status");
    expect(html).toContain("Fechado");
    expect(html.indexOf("Data do Evento")).toBeLessThan(html.indexOf("Criado em"));
    expect(html).toContain(createdLabel);
  });

  it("data de criacao invalida vira traco", () => {
    const html = markup({ proposals: [{ ...proposal, createdAt: "nope" } as Proposal] });
    expect(html).toContain(">-</td>");
  });

  it("eventos mostra valor sem status e sem a coluna de criacao", () => {
    const html = markup({ kind: "events" });
    expect(html).toContain("Duska Pereira");
    expect(html).toContain("Valor Total");
    expect(html).toContain("4.276,00");
    expect(html).not.toContain("Status");
    expect(html).not.toContain("Fechado");
    expect(html).not.toContain("Criado em");
  });

  it("sem VIEW_AMOUNTS esconde a coluna de valor", () => {
    const html = markup({ kind: "events", showAmount: false });
    expect(html).not.toContain("Valor Total");
    expect(html).not.toContain("4.276,00");
  });

  it("lista vazia fala de evento e ocupa as colunas visiveis", () => {
    const events = markup({ kind: "events", proposals: [] });
    expect(events).toContain("Nenhum evento encontrado para Nov/2026.");
    expect(events).toContain('colSpan="3"');

    const hidden = markup({ kind: "events", proposals: [], showAmount: false });
    expect(hidden).toContain('colSpan="2"');

    const budgets = markup({ proposals: [] });
    expect(budgets).toContain("Nenhum orçamento encontrado para Nov/2026.");
    expect(budgets).toContain('colSpan="5"');
  });

  it("C11 o mesmo selo aparece aberto ou fechado e some sem parceiro", () => {
    const origin = { name: "Marina", contactId: "c1" };
    const closed = markup({
      showOrigin: true,
      proposals: [{ ...proposal, status: "FECHADO", referrer: origin } as Proposal],
    });
    const open = markup({
      showOrigin: true,
      proposals: [{ ...proposal, status: "ABERTO", approved: false, referrer: origin } as Proposal],
    });
    expect(closed).toContain("Indicado por Marina");
    expect(open).toContain("Indicado por Marina");
    expect(closed).toContain("Fechado");
    expect(open).toContain("Aberto");
    expect(closed).not.toContain("rateBps");

    const plain = markup({ showOrigin: true, proposals: [{ ...proposal, referrer: undefined } as Proposal] });
    expect(plain).toContain("Duska Pereira");
    expect(plain).not.toContain("Indicado por");

    const hidden = markup({
      showOrigin: false,
      proposals: [{ ...proposal, referrer: origin } as Proposal],
    });
    expect(hidden).not.toContain("Indicado por");
  });
});
