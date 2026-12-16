import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { activeIncentiveSummary, filterActiveIncentives, SellerAvailableIncentives, SellerIncentiveOffers, type ActiveSellerIncentive } from "./SellerCommissionSettings";

const offer = {
  id: "offer-1", name: "Filmagem (seg a quinta)", rentalCategoryId: "film", partnershipId: null,
  rateBps: 1200, eventFrom: null, eventThrough: null, weekdays: "1,2,3,4", confirmThrough: null,
  categoryName: "Filmagem", standardRateBps: 800, acceptedAt: null as string | null,
};

const data = {
  generalRateBps: 800,
  standards: [{ id: "film", name: "Filmagem", rateBps: 800 }],
  offers: [offer],
  history: [],
};

function render(props: Partial<Parameters<typeof SellerIncentiveOffers>[0]> = {}) {
  return renderToStaticMarkup(
    <SellerIncentiveOffers
      data={data}
      pending={false}
      failed={false}
      accepting={false}
      acceptErrorId={null}
      acceptError={null}
      onRetry={() => undefined}
      onAccept={() => undefined}
      {...props}
    />,
  );
}

describe("oferta na página de comissões do vendedor", () => {
  it("sai da visão geral e ganha item e rota próprios", () => {
    const overview = readFileSync("src/pages/SellerOverview.tsx", "utf8");
    const layout = readFileSync("src/components/sellers/SellerMarketplaceLayout.tsx", "utf8");
    const app = readFileSync("src/App.tsx", "utf8");
    const block = overview.slice(overview.indexOf('className="space-y-6"'));
    expect(block).toContain("Ver comissões");
    expect(block).toContain("/comissoes");
    expect(overview).not.toContain("SellerIncentivesPanel");
    expect(layout.indexOf('title: "Visão geral"')).toBeLessThan(layout.indexOf('title: "Comissões"'));
    expect(app).toContain('path="comissoes"');
  });

  it("mostra a oferta na seção, com a taxa, o selo e Aceitar oferta", () => {
    const html = render();
    expect(html).toContain("rounded-2xl border bg-white p-5 shadow-sm");
    expect(html).not.toContain("text-3xl");
    expect(html).not.toContain("Taxas padrão");
    expect(html).not.toContain("Incentivos disponíveis");
    expect(html).toContain("w-fit");
    expect(html).toContain("border-violet-200 bg-violet-100");
    expect(html).toContain("Oferta de filmagem");
    expect(html).toContain("12% de comissão");
    expect(html).toContain("+4 pontos percentuais");
    expect(html).toContain("Para eventos de segunda a quinta");
    expect(html).toContain("Aceitar oferta");
    expect(html).toContain("Padrão geral");
  });

  it("resume dias soltos, o intervalo de datas e o prazo de confirmação", () => {
    const html = renderToStaticMarkup(
      <SellerAvailableIncentives
        offers={[{ ...offer, weekdays: "1,3,5", eventFrom: "2026-03-01", eventThrough: "2026-03-31", confirmThrough: "2026-02-20" }]}
        acceptingId={null}
        acceptErrorId={null}
        acceptError={null}
        onAccept={() => undefined}
      />,
    );
    expect(html).toContain("Para eventos de segunda, quarta e sexta, de 01/03/2026 a 31/03/2026");
    expect(html).toContain("Confirmar reserva até 20/02/2026");
  });

  it("a oferta aceita fica só no histórico", () => {
    const html = render({ data: { ...data, offers: [], history: [{ ...offer, acceptedAt: "2026-12-15T15:00:00.000Z" }] } });
    expect(html).toContain("Incentivos aceitos");
    expect(html).toContain("Aceite em");
    expect(html).not.toContain("Aceitar oferta");
  });

  it("conta o prazo inclusive de 7 dias e não mistura o histórico vencido na projeção", () => {
    const row = (id: string, nextLimitOn: string | null, name = id): ActiveSellerIncentive => ({
      ...offer, id, name, acceptedAt: "2026-12-01T15:00:00.000Z", nextLimitOn,
    });
    const rows = [row("hoje", "2026-12-16"), row("limite", "2026-12-23"), row("depois", "2026-12-24"), row("aberto", null, "Sem data")];
    expect(activeIncentiveSummary(rows, "2026-12-16")).toEqual({ active: 4, categories: 1, expiring: 2 });
    expect(filterActiveIncentives(rows, "2026-12-16", { q: "sem", category: "", deadline: "none" }).map(({ id }) => id)).toEqual(["aberto"]);
    expect(filterActiveIncentives(rows, "2026-12-16", { q: "", category: "outra", deadline: "" })).toEqual([]);
  });

  it("o vazio fica na seção e o erro pede para tentar de novo", () => {
    const empty = render({ data: { ...data, offers: [] } });
    expect(empty).toContain("Nenhum incentivo disponível neste momento");
    expect(empty).toContain("Nenhum incentivo aceito ainda");
    expect(empty).not.toContain("border-violet-200");
    const failed = render({ data: null, failed: true });
    expect(failed).toContain("Tentar de novo");
    expect(failed).not.toContain("border-violet-200");
    expect(failed).not.toContain("Taxa atual");
  });
});
