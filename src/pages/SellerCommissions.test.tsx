import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SellerCommissionsView } from "./SellerCommissions";
import { PUBLIC_ROUTES as axiosPublicRoutes } from "@/lib/axios";
import { PUBLIC_ROUTES as bootstrapPublicRoutes } from "@/hooks/useBootstrapUser";
import { sellerCommissionSearch, sellerCommissionTab, sellerStatementQuery } from "@/lib/seller-report-tabs";
import type { SellerExtractFilters } from "@/components/sellers/SellerReportPanels";
import type { SellerTabReport } from "@/lib/seller-report-tabs";

const offer = {
  id: "offer-1", name: "Filmagem (seg a quinta)", rentalCategoryId: "film", partnershipId: null,
  rateBps: 1200, eventFrom: null, eventThrough: null, weekdays: "1,2,3,4", confirmThrough: null,
  categoryName: "Filmagem", standardRateBps: 800, acceptedAt: null as string | null,
};

const incentives = {
  generalRateBps: 800,
  standards: [{ id: "film", name: "Filmagem", rateBps: 800 }],
  offers: [offer],
  history: [],
};

const filters: SellerExtractFilters = { q: "", status: "", category: "" };

const report = {
  venueName: "Casa", activeSince: "2026-08-18", status: "ok", tab: "comissoes",
  period: { year: "2026", month: 12, start: "2026-12-01", end: "2027-01-01" },
  data: {
    generatedCents: "1000", netReceivedCents: "400", currentPendingCents: "600", balanceAsOf: "2026-12-16",
    categoryOptions: [{ key: "WEDDING" }, { key: "NONE" }], series: [],
    statement: { nextCursor: "cursor", items: [{
      rowKey: "row", reference: "interno", eventLabel: "Casamento", publicRef: "pub-1", category: "WEDDING",
      date: "2026-12-10", kind: "ACCRUAL", status: "DUE", rateBps: 1200, rateOrigin: null, basisCents: "10000",
      amountCents: "1000", endedDate: null, pendingAmountCents: "600",
    }, {
      rowKey: "zero", reference: "interno-2", eventLabel: "Sem taxa", publicRef: "pub-2", category: null,
      date: "2026-12-11", kind: "ACCRUAL", status: "ZERO", rateBps: 0, rateOrigin: null, basisCents: "0",
      amountCents: "0", endedDate: null, pendingAmountCents: undefined,
    }] },
  },
} as Extract<SellerTabReport, { tab: "comissoes" }>;

function view(props: Partial<Parameters<typeof SellerCommissionsView>[0]> = {}) {
  return renderToStaticMarkup(
    <SellerCommissionsView
      tab="comissoes"
      onTabChange={() => undefined}
      accountReady
      loginHref="/vendedor/entrar?voltar=/vendedor/casa/comissoes"
      incentives={incentives}
      incentivesPending={false}
      incentivesFailed={false}
      onRetryIncentives={() => undefined}
      acceptingId={null}
      acceptErrorId={null}
      acceptError={null}
      notice=""
      refreshFailed={false}
      onAccept={() => undefined}
      onRefreshLists={() => undefined}
      period={{ year: "2026", month: 12 }}
      onPeriod={() => undefined}
      report={report}
      reportPending={false}
      reportFailed={false}
      filters={filters}
      hasPrevious={false}
      onFilters={() => undefined}
      onClearFilters={() => undefined}
      onPage={() => undefined}
      onRetryReport={() => undefined}
      activeFilters={{ q: "", category: "", deadline: "" }}
      onActiveFilters={() => undefined}
      onClearActiveFilters={() => undefined}
      {...props}
    />,
  );
}

describe("abas de comissões do vendedor", () => {
  it("abre em Comissões, aceita link direto e volta para a aba anterior", () => {
    expect(sellerCommissionTab("")).toBe("comissoes");
    expect(sellerCommissionTab("?aba=comissoes")).toBe("comissoes");
    expect(sellerCommissionTab("?aba=taxas")).toBe("taxas");
    expect(sellerCommissionTab("?aba=incentivos")).toBe("incentivos");
    expect(sellerCommissionTab("?aba=desconhecida")).toBe("comissoes");
    expect(sellerCommissionSearch("", "taxas")).toBe("?aba=taxas");
    expect(sellerCommissionSearch("?aba=taxas&origem=menu", "comissoes")).toBe("?origem=menu");
    expect(sellerCommissionSearch("?aba=taxas", "incentivos")).toBe("?aba=incentivos");
  });

  it("mostra as três abas, os KPIs e o saldo parcial", () => {
    const html = view();
    expect(html).toContain("Comissões");
    expect(html).toContain("Visão geral");
    expect(html).toContain("Incentivos");
    expect(html).not.toContain("vigente");
    expect(html).toContain('role="tablist"');
    expect(html).toContain("w-fit");
    expect(html).toContain("border-b-4");
    expect(html).toContain("rounded-3xl border bg-white p-4 shadow-sm sm:p-5");
    expect(html).toContain("rounded-full");
    expect(html).toContain("Evento ou referência");
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain("Gerada no período");
    expect(html).toContain("Recebida no período");
    expect(html).toContain("Saldo atual a receber");
    expect(html).toContain("pub-1 · Casamento");
    expect(html).toContain("Apuração");
    expect(html).toContain("A receber");
    expect(html).toContain("Saldo a receber R$ 6,00");
    expect(html).toContain("Sem comissão");
    expect(html).toContain("Próxima");
    expect(html).not.toContain("Aceitar oferta");
    expect(axiosPublicRoutes).toContain("/vendedor/:venueId/comissoes");
    expect(bootstrapPublicRoutes).toContain("/vendedor/:venueId/comissoes");
  });

  it("pede o extrato filtrado e esvazia a busca em branco", () => {
    expect(sellerStatementQuery({ year: "2026", month: 12 }, "comissoes", "cursor", {
      status: "DUE", category: "NONE", q: "  café ",
    })).toBe("year=2026&month=12&tab=comissoes&cursor=cursor&status=DUE&category=NONE&q=caf%C3%A9");
    expect(sellerStatementQuery({ year: "2026", month: null }, "orcamentos", undefined, { status: "DUE" }))
      .toBe("year=2026&month=&tab=orcamentos");
  });

  it("mostra o vazio filtrado e o período inválido só com a resposta atual", () => {
    const empty = view({ filters: { q: "festa", status: "", category: "" }, report: {
      ...report, data: { ...report.data!, statement: { items: [], nextCursor: null } },
    } });
    expect(empty).toContain("Nenhum lançamento neste recorte.");
    expect(empty).toContain("Limpar filtros");
    const initial = view({ report: { ...report, data: { ...report.data!, statement: { items: [], nextCursor: null } } } });
    expect(initial).toContain("Nenhum lançamento neste período.");
    expect(initial).not.toContain("Limpar filtros");
    const before = view({ report: { ...report, status: "before-activation", data: null } });
    expect(before).toContain("O período selecionado é anterior ao início como vendedor neste espaço.");
    expect(before).not.toContain("Gerada no período");
  });

  it("separa o erro do extrato e oferece nova tentativa", () => {
    const html = view({ report: null, reportFailed: true });
    expect(html).toContain("Não foi possível carregar as comissões.");
    expect(html).toContain("Tentar de novo");
    expect(html).not.toContain("Nenhum lançamento neste período.");
  });

  it("a sessão legada vê o extrato e o convite nas abas da conta", () => {
    const extract = view({ accountReady: false, incentives: null });
    expect(extract).toContain("A receber");
    expect(extract).not.toContain("Aceitar oferta");
    const rates = view({ tab: "taxas", accountReady: false, incentives: null });
    expect(rates).toContain("Entre com sua conta de vendedor para consultar e aceitar incentivos.");
    expect(rates).toContain("/vendedor/entrar?voltar=/vendedor/casa/comissoes");
    expect(rates).not.toContain("Taxas padrão");
  });

  it("mostra a oferta na aba Taxas e anuncia o aceite", () => {
    const html = view({ tab: "taxas", acceptingId: "offer-1", notice: "Oferta aceita" });
    expect(html).toContain("Padrão geral");
    expect(html).not.toContain("Taxas padrão");
    expect(html).not.toContain("Incentivos disponíveis");
    expect(html).toContain("Aceitando…");
    expect(view({ tab: "taxas" })).toContain("Aceitar oferta");
    expect(html).toContain("Oferta aceita");
    expect(html).toContain("Ver incentivos");
    expect(html).not.toContain("vigente");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("Extrato de comissões");
  });

  it("lista vigentes e não vigentes em colunas e o filtro de 7 dias recorta a tabela", () => {
    const accepted = {
      ...incentives,
      asOf: "2026-12-16",
      offers: [],
      activeAccepted: [{
        ...offer, id: "vigente", name: "Café corporativo", acceptedAt: "2026-12-01T15:00:00.000Z",
        confirmThrough: "2026-12-20", eventThrough: "2026-12-22", nextLimitOn: "2026-12-20",
      }, {
        ...offer, id: "longo", name: "Ano que vem", acceptedAt: "2026-11-01T15:00:00.000Z",
        confirmThrough: "2027-03-01", eventThrough: "2027-03-01", nextLimitOn: "2027-03-01",
      }],
      history: [
        { ...offer, id: "vigente", name: "Café corporativo", acceptedAt: "2026-12-01T15:00:00.000Z" },
        { ...offer, id: "vencido", name: "Oferta encerrada", acceptedAt: "2026-10-01T15:00:00.000Z" },
      ],
    };
    const html = view({ tab: "incentivos", incentives: accepted });
    expect(html).toContain("Incentivos");
    expect(html).toContain("aria-label=\"Incentivos aceitos\"");
    expect(html).toContain("Situação");
    expect(html).toContain("Vigente");
    expect(html).toContain("Não");
    expect(html).toContain("rounded-3xl border bg-white p-4 shadow-sm sm:p-5");
    expect(html).toContain("Nome do incentivo");
    expect(html).toContain("Qualquer prazo");
    expect(html).toContain("Categorias com incentivo");
    expect(html).toContain("Vencem em até 7 dias");
    expect(html.indexOf("Café corporativo")).toBeLessThan(html.indexOf("Ano que vem"));
    expect(html.indexOf("Ano que vem")).toBeLessThan(html.indexOf("Oferta encerrada"));
    expect(html.split("Café corporativo").length - 1).toBe(1);
    expect(html).toContain("Confirmar até 20/12/2026");
    expect(html).toContain("Eventos até 22/12/2026");
    expect(html).toContain("01/10/2026");
    expect(html).not.toContain("Ver histórico de aceites");
    const soon = view({
      tab: "incentivos",
      activeFilters: { q: "cafe", category: "", deadline: "soon" },
      incentives: accepted,
    });
    expect(soon).toContain("Café corporativo");
    expect(soon).toContain("Vigente");
    expect(soon).not.toContain("Ano que vem");
    expect(soon).not.toContain("Oferta encerrada");
    const empty = view({
      tab: "incentivos",
      incentives: { ...incentives, offers: [], activeAccepted: [], history: [] },
    });
    expect(empty).toContain("Nenhum incentivo");
    expect(empty).not.toContain("Situação");
    const missed = view({
      tab: "incentivos",
      activeFilters: { q: "inexistente", category: "", deadline: "" },
      incentives: accepted,
    });
    expect(missed).toContain("Nenhum incentivo neste recorte.");
    expect(missed).toContain("Limpar filtros");
  });
});
