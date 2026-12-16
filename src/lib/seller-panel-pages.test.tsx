import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { describe, expect, it } from "vitest";
import { SellerOverviewSkeleton, SellerNoticesSkeleton, sellerQuotesPerClose } from "@/components/sellers/seller-panel-chrome";
import { SellerCopyIndication, SellerOverviewView } from "@/pages/SellerOverview";
import { SellerReportsView, SellerReportPanelSkeleton } from "@/components/sellers/SellerReportPanels";
import { sellerReportPeriod } from "@/lib/seller-report-tabs";
import { SellerNoticesView } from "@/pages/SellerNotices";
import SellerLogin from "@/pages/SellerLogin";
import { PartnerPortalView } from "@/pages/PartnerPortal";
import { SellerBudgetRowsSkeleton } from "@/components/sellers/seller-loading";
import { sellerReportQuery } from "@/lib/seller-session";
import type { PortalProjection } from "@/services/partner-portal.service";

const projection: PortalProjection = {
  venue: { name: "Casa", host: "" },
  profile: { name: "Ana", role: null, category: null },
  publicCode: "abc",
  rateBps: null,
  summary: {
    requests: 3,
    closed: 1,
    generated: "1000",
    void: "0",
    paid: "200",
    pending: "300",
    review: "400",
  },
  items: [],
  nextCursor: null,
};

describe("páginas do vendedor", () => {
  it("mostra o conteúdo público e os destinos da navegação quando o Google está indisponível", () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/vendedor/entrar">
        <GoogleOAuthProvider clientId="">
          <SellerLogin />
        </GoogleOAuthProvider>
      </StaticRouter>,
    );

    expect(html).toContain("Indique eventos.");
    expect(html).toContain('href="#acesso"');
    expect(html).toContain('id="acesso" aria-labelledby="seller-access-title"');
    expect(html).toContain('id="seller-access-title" tabindex="-1"');
    expect(html).toContain('href="#como-funciona"');
    expect(html).toContain('id="como-funciona"');
    expect(html).toContain("Compartilhe seu link");
    expect(html).toContain("Acompanhe os orçamentos");
    expect(html).toContain("Consulte suas comissões");
    expect(html).toContain('role="alert"');
    expect(html).toContain("O login com Google está indisponível no momento.");
  });

  it("reserva o espaço do botão enquanto o Google inicializa", () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/vendedor/entrar">
        <GoogleOAuthProvider clientId="test-client">
          <SellerLogin />
        </GoogleOAuthProvider>
      </StaticRouter>,
    );
    expect(html).toContain('<span class="sr-only">Preparando o login com Google</span>');
    expect(html).toContain("motion-reduce:animate-none");
    expect(html).not.toContain("Carregando o login");
  });

  it("renderiza as linhas de espera durante a paginação do portal do vendedor", () => {
    const html = renderToStaticMarkup(
      <PartnerPortalView
        projection={{ ...projection, nextCursor: "next" }}
        onNext={() => undefined}
        loadingMore
        loadingMoreFallback={<SellerBudgetRowsSkeleton label="Buscando mais orçamentos" />}
      />,
    );
    expect(html).toContain('<span class="sr-only">Buscando mais orçamentos</span>');
    expect(html).toContain("Carregar mais orçamentos");
    expect(html).not.toContain("Carregando…");
  });

  it("a visão geral usa o filtro e os oito cards do espaço", () => {
    const html = renderToStaticMarkup(
      <SellerOverviewView
        projection={projection}
        report={{ requests: 2, closed: 1, generated: "1500", pending: "300", paid: "200" }}
        year={2026}
        month={12}
        numbersLoading={false}
        failed={false}
        onYearChange={() => undefined}
        onMonthChange={() => undefined}
        onSelectAll={() => undefined}
        onRetry={() => undefined}
      />,
    );
    const order = ["Taxa atual", "Orçamentos", "Fechados", "Conversão", "Pendente", "Recebido", "Revisão", "Gerado"];
    let cursor = -1;
    for (const label of order) {
      const at = html.indexOf(label);
      expect(at).toBeGreaterThan(cursor);
      cursor = at;
    }
    expect(html).toContain("rounded-3xl");
    expect(html).toContain("1 a cada 2");
    expect(html).toContain("—");
    expect(html).toContain("R$ 4,00");
    expect(html).toContain("R$ 15,00");
    expect(html).not.toContain("Nenhum orçamento ainda");
    expect(html).toContain("h-11 w-11");
    expect(html).toContain("são valores gerais");
  });

  it("a conversão conta orçamentos por evento fechado", () => {
    expect(sellerQuotesPerClose(2, 1)).toBe("1 a cada 2");
    expect(sellerQuotesPerClose(7, 2)).toBe("1 a cada 3,5");
    expect(sellerQuotesPerClose(0, 0)).toBe("—");
    expect(sellerQuotesPerClose(4, 0)).toBe("—");
    const empty = renderToStaticMarkup(
      <SellerOverviewView
        projection={projection}
        report={{ requests: 0, closed: 0, generated: "0", pending: "0", paid: "0" }}
        year={2026}
        month={12}
        numbersLoading={false}
        failed={false}
        onYearChange={() => undefined}
        onMonthChange={() => undefined}
        onSelectAll={() => undefined}
        onRetry={() => undefined}
      />,
    );
    expect(empty).toContain("Conversão");
    expect(empty).not.toContain("1 a cada");
  });

  it("o skeleton da visão geral tem o filtro e a grade", () => {
    const html = renderToStaticMarkup(<SellerOverviewSkeleton />);
    expect(html.match(/h-11 w-11 shrink-0/g)?.length).toBe(8);
    expect(html).toContain("rounded-3xl");
    expect(html).not.toContain("Buscando orçamentos");
  });

  it("mantém os indicadores gerais enquanto atualiza o período", () => {
    const html = renderToStaticMarkup(
      <SellerOverviewView
        projection={projection}
        report={null}
        year={2026}
        month={12}
        numbersLoading
        failed={false}
        onYearChange={() => undefined}
        onMonthChange={() => undefined}
        onSelectAll={() => undefined}
        onRetry={() => undefined}
      />,
    );
    expect(html).toContain("Buscando indicadores do período");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Taxa atual");
    expect(html).not.toContain('aria-label="Link da indicação"');
  });

  it("oferece a cópia do link em um botão", () => {
    const html = renderToStaticMarkup(<SellerCopyIndication projection={projection} />);
    expect(html).toContain("Copiar link de indicação");
    expect(html).not.toContain("<input");
  });

  it("o skeleton de relatórios contém três cards e espaço para o gráfico e o extrato", () => {
    const html = renderToStaticMarkup(<SellerReportPanelSkeleton tab="comissoes" />);
    expect(html.match(/h-11 w-11 shrink-0/g)?.length).toBe(3);
    expect(html).toContain("h-60");
  });

  it("o skeleton de notificações traz quatro linhas", () => {
    const html = renderToStaticMarkup(<SellerNoticesSkeleton />);
    expect(html.match(/h-10 w-10 shrink-0/g)?.length).toBe(4);
  });

  it("período sem indicações mostra zeros sem inventar uma taxa de conversão", () => {
    const html = renderToStaticMarkup(
      <SellerReportsView onPage={() => undefined} report={{
        venueName: "Casa", activeSince: "2026-08-18", status: "ok", tab: "orcamentos",
        period: { year: "2026", month: null, start: "2026-08-18", end: "2027-01-01" },
        data: { indicated: 0, approved: 0, conversionRate: null, series: [], categories: [] },
      }} />,
    );
    expect(html).toContain("Orçamentos indicados");
    expect(html).toContain(">0<");
    expect(html).toContain(">—<");
    expect(html).toContain("h-11 w-11");
    expect(sellerReportQuery("2026", "")).toBe("year=2026&month=");
  });

  it("mantém o mês válido e abre o anual quando o mês antecede a ativação", () => {
    expect(sellerReportPeriod({ year: "2026", month: 7 }, "2026-08-18")).toEqual({ year: "2026", month: null });
    expect(sellerReportPeriod({ year: "2026", month: 8 }, "2026-08-18")).toEqual({ year: "2026", month: 8 });
  });

  it("exibe estorno negativo e saldo atual independente no extrato", () => {
    const html = renderToStaticMarkup(<SellerReportsView onPage={() => undefined} report={{
      venueName: "Casa", activeSince: "2026-08-18", status: "ok", tab: "comissoes",
      period: { year: "2027", month: 1, start: "2027-01-01", end: "2027-02-01" },
      data: {
        generatedCents: "0", netReceivedCents: "-15000", currentPendingCents: "10000",
        balanceAsOf: "2027-01-07", categoryOptions: [], series: [], statement: { nextCursor: null, items: [{
          rowKey: "row", reference: "reference", eventLabel: "", publicRef: "", category: null, date: "2027-01-05", kind: "REVERSE",
          status: "REVIEW", rateBps: 1000, rateOrigin: "INCENTIVE", basisCents: "150000", amountCents: "-15000",
          endedDate: null, pendingAmountCents: undefined,
        }] },
      },
    }} />);
    expect(html).toContain("Estorno");
    expect(html).toContain("Em revisão");
    expect(html).toContain("Incentivo");
    expect(html).toContain("Saldo atual a receber");
    expect(html).toContain("150,00");
  });

  it("a lista de avisos mostra o texto do dono e a ação de lida", () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/vendedor/venue-1/notificacoes">
      <SellerNoticesView
        venueId="venue-1"
        page={{
          items: [{ id: "a", kind: "REFERRAL", text: "Novo orçamento por indicação", createdAt: "2026-12-12T15:00:00.000Z", read: false, reference: "ref" }],
          summary: { total: 1, unread: 1, read: 0, last1Day: 1, last7Days: 1, last30Days: 1 },
          total: 1,
          page: 1,
          totalPages: 1,
        }}
        onMark={() => undefined}
        onProposal={() => undefined}
        onClear={() => undefined}
      />
      </StaticRouter>,
    );
    expect(html).toContain("Novo orçamento por indicação");
    expect(html).toContain("Marcar como lida");
    expect(html).toContain("Não lida");
    expect(html).toContain("Ver orçamento");
    expect(html).not.toContain("Visita");
  });

  it("a oferta abre a visão geral com o rótulo Incentivo e sem taxa no texto", () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/vendedor/venue-1/notificacoes">
      <SellerNoticesView
        venueId="venue-1"
        page={{
          items: [{ id: "i", kind: "INCENTIVE_OFFER", text: "Nova oferta de comissão", createdAt: "2026-12-15T15:00:00.000Z", read: false, reference: null }],
          summary: { total: 1, unread: 1, read: 0, last1Day: 1, last7Days: 1, last30Days: 1 },
          total: 1,
          page: 1,
          totalPages: 1,
        }}
        onMark={() => undefined}
        onProposal={() => undefined}
        onClear={() => undefined}
      />
      </StaticRouter>,
    );
    expect(html).toContain("Nova oferta de comissão");
    expect(html).toContain("Incentivo");
    expect(html).toContain("Ver oferta");
    expect(html).toContain('href="/vendedor/venue-1"');
    expect(html).not.toContain(">Comissão<");
    expect(html).not.toContain("%");
  });
});
