import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { Route, Routes } from "react-router-dom";
import { StaticRouter } from "react-router-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SellerAreaGuard } from "@/components/sellers/SellerMarketplaceLayout";
import { VenueSellerMarketTabs } from "@/components/sellers/seller-market-scope";
import { storeSellerAccount, type MarketApplication, type MarketNoticePage } from "@/lib/seller-marketplace";
import { SellerApplicationNotices } from "./SellerApplicationNotices";
import { SellerApplications, SellerApplicationDetail } from "./SellerApplications";
import { SellerDiscovery, SellerDiscoveryDetail } from "./SellerDiscovery";
import { SellerDiscoveryPreferences, SellerSpaces } from "./SellerSpaces";

vi.mock("react-router-dom", async (importOriginal) => {
  const router = await importOriginal<typeof import("react-router-dom")>();
  return { ...router, Navigate: ({ to }: { to: string }) => <a href={to}>Redirecionar</a> };
});

const prefix = ["seller-market", "seller-1"];
const noticePage: MarketNoticePage = {
  items: [{ id: "notice-1", applicationId: "application-1", kind: "ACCEPTED", createdAt: "2026-12-13T12:00:00Z", read: false }],
  unreadCount: 1,
  nextCursor: null,
};
const application: MarketApplication = {
  applicationId: "application-1",
  venueId: "venue-1",
  venueName: "AR756",
  sellerName: "Ana",
  status: "ACCEPTED",
  initiatorKind: "SELLER",
  awaitingActorKind: null,
  version: 2,
  offerRevision: 2,
  actions: [],
  offers: [
    { revision: 1, rateBps: 500, basisPolicy: "event", actorKind: "SELLER", createdAt: "2026-12-13T11:00:00Z" },
    { revision: 2, rateBps: 800, basisPolicy: "event", actorKind: "VENUE", createdAt: "2026-12-13T12:00:00Z" },
  ],
};

function renderInbox(path: string, discovery: boolean | null, loading?: "session" | "content" | "next", hasActivePartnership?: boolean) {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key) ?? null,
  });
  const client = new QueryClient();
  if (discovery !== null) {
    const account = { id: "seller-1", displayName: "Ana" };
    const capabilities = { account: true, discovery };
    storeSellerAccount({ session: "test-session", expiresAt: "2099-01-01", account, capabilities });
    if (loading !== "session") {
      client.setQueryData([...prefix, "me"], { account, capabilities });
      client.setQueryData([...prefix, "notice-count"], noticePage);
      client.setQueryData([...prefix, "application-pending-count"], { count: 2 });
    }
    if (loading !== "session" && loading !== "content") {
      const cursor = loading === "next" ? "next-page" : null;
      const applicationsKey = [...prefix, "applications", ""];
      const noticesKey = [...prefix, "application-notices", ""];
      client.setQueryData(applicationsKey, { pages: [{ items: [application], nextCursor: cursor }], pageParams: [null] });
      client.setQueryData(noticesKey, { pages: [{ ...noticePage, nextCursor: cursor }], pageParams: [null] });
      client.setQueryData([...prefix, "catalog", { q: "", state: "", city: "", eventType: "", guests: "" }], {
        pageParams: [null, "next"],
        pages: [
          { items: [{ id: "venue-1", name: "AR756", city: "São Paulo", state: "SP", maxGuest: 120, slogan: "O OÁSIS URBANO",
            logoUrl: "/logo.svg", proposalPrimaryColor: "#112233", proposalSecondaryColor: "#ffffff", proposalTextColor: "#eeeeee" }],
          nextCursor: "next", summary: { matchedSpaces: 12, matchedCities: 3, openApplications: 2 } },
          { items: [{ id: "venue-2", name: "Casa Ipê" }], nextCursor: null, summary: { matchedSpaces: 13, matchedCities: 4, openApplications: 2 } },
        ],
      });
      if (loading === "next") {
        for (const queryKey of [applicationsKey, noticesKey]) {
          client.getQueryCache().find({ queryKey })?.setState({
            fetchStatus: "fetching", fetchMeta: { fetchMore: { direction: "forward" } },
          });
        }
      }
    }
  }
  if (hasActivePartnership !== undefined) {
    client.setQueryData([...prefix, "discovery", "casa"], { id: "casa", name: "AR756", hasActivePartnership });
  }
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <StaticRouter location={path}>
        <Routes>
          <Route path="/vendedor" element={<SellerAreaGuard allowLegacy />}>
            <Route index element={<SellerSpaces />} />
            <Route element={<SellerAreaGuard />}>
              <Route path="solicitacoes" element={<SellerApplications side="SELLER" />} />
              <Route path="solicitacoes/:applicationId" element={<SellerApplicationDetail side="SELLER" />} />
              <Route path="notificacoes" element={<SellerApplicationNotices />} />
              <Route path="procurar-espacos" element={<SellerDiscovery side="SELLER" />} />
              <Route path="procurar-espacos/:profileId" element={<SellerDiscoveryDetail side="SELLER" />} />
              <Route path="perfil" element={<SellerDiscoveryPreferences side="SELLER" />} />
            </Route>
          </Route>
        </Routes>
      </StaticRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

it.each([true, false])("mostra a ação apropriada para o perfil com vínculo ativo %s", (active) => {
  const html = renderInbox("/vendedor/procurar-espacos/casa", true, undefined, active);
  if (active) {
    expect(html).toContain("Você já é vendedor deste espaço.");
    expect(html).toContain('href="/vendedor/casa">Abrir painel do espaço');
    expect(html).not.toContain("Enviar proposta");
  } else {
    expect(html).toContain("Enviar proposta");
    expect(html).not.toContain("Abrir painel do espaço");
  }
});

it("mostra os totais do catálogo, o percurso para o perfil e a marca cadastrada", () => {
  const html = renderInbox("/vendedor/procurar-espacos", true);
  expect(html).toContain("12 espaços encontrados");
  expect(html).not.toContain("13 espaços encontrados");
  expect(html).toContain("Cidades nos resultados");
  expect(html).toContain("Solicitações em andamento");
  expect(html).toContain('aria-label="Buscar espaço pelo nome"');
  expect(html).toContain('href="/vendedor/procurar-espacos/venue-1"');
  expect(html).toMatch(/<a[^>]*aria-label="Ver perfil de AR756"[^>]*>[\s\S]*?src="\/logo\.svg"[\s\S]*?<\/a>/);
  expect(html).not.toContain(">Ver perfil<");
  expect(html).toContain('src="/logo.svg"');
  expect(html).toContain('alt="AR756"');
  expect(html).toContain("O OÁSIS URBANO");
  expect(html).toContain("background-color:#112233;color:#eeeeee");
  expect(html).toContain("background-color:#ffffff;color:#000000");
  expect(html).toContain("Casa Ipê");
});

describe("solicitações e notificações da conta do vendedor", () => {
  it("mostra a comissão vigente e os contadores de pendências e notificações", () => {
    const html = renderInbox("/vendedor/solicitacoes", true);
    expect(html).toContain('aria-label="Solicitações do vendedor"');
    expect(html).toContain("AR756");
    expect(html).toContain("Aceita");
    expect(html).toContain("8%");
    expect(html).not.toContain("5%");
    expect(html).not.toContain("Acordo concluído");
    expect(html).toContain('aria-label="Notificações, 1 não lidas"');
    expect(html).toContain('aria-label="Solicitações, 2 pendentes"');
    expect(html).toContain('href="/vendedor/notificacoes"');
  });

  it("mostra o filtro de leitura e abre a solicitação vinculada à notificação", () => {
    const html = renderInbox("/vendedor/notificacoes", true);
    expect(html).toContain("Acordo concluído");
    expect(html).toContain("Marcar como lida");
    expect(html).toContain('value="unread"');
    expect(html).toContain('value="read"');
    expect(html).toContain('href="/vendedor/solicitacoes/application-1"');
    expect(html).not.toContain('aria-label="Solicitações do vendedor"');
  });

  it("redireciona para o login da conta quando não há sessão", () => {
    const html = renderInbox("/vendedor/notificacoes", null);
    expect(html).toContain('href="/vendedor/entrar?voltar=%2Fvendedor%2Fnotificacoes"');
    expect(html).not.toContain("Acordo concluído");
  });

  it("redireciona para Espaços quando a conta não tem acesso à descoberta", () => {
    const html = renderInbox("/vendedor/notificacoes", false);
    expect(html).toContain('href="/vendedor"');
    expect(html).not.toContain("Acordo concluído");
  });
});

it.each([0, 3])("atualiza a bolinha da aba Solicitações para o total %s", (count) => {
  const client = new QueryClient();
  client.setQueryData(["venue-seller-market", "venue-1", "application-pending-count"], { count });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <StaticRouter location="/venue/venue-1/sellers">
        <Routes>
          <Route path="/venue/:id/sellers" element={<VenueSellerMarketTabs />} />
        </Routes>
      </StaticRouter>
    </QueryClientProvider>,
  );
  expect(html.includes('aria-label="Solicitações, 3 pendentes"')).toBe(count > 0);
  expect(html.includes("bg-red-600")).toBe(count > 0);
  expect(html).toContain('href="/venue/venue-1/sellers/solicitacoes"');
  expect(html).toContain('href="/venue/venue-1/sellers/incentivos"');
  expect(anchor(html, "/venue/venue-1/sellers/incentivos")).not.toContain("aria-current");
});

function anchor(html: string, href: string) {
  const at = html.indexOf(`href="${href}"`);
  const start = html.lastIndexOf("<a ", at);
  return html.slice(start, html.indexOf("</a>", start));
}

it("marca a aba Incentivos na rota de incentivos", () => {
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <StaticRouter location="/venue/venue-1/sellers/incentivos">
        <Routes>
          <Route path="/venue/:id/sellers/incentivos" element={<VenueSellerMarketTabs />} />
        </Routes>
      </StaticRouter>
    </QueryClientProvider>,
  );
  const tab = anchor(html, "/venue/venue-1/sellers/incentivos");
  expect(tab).toContain("aria-current=\"page\"");
  expect(tab).toContain("Incentivos");
  expect(anchor(html, "/venue/venue-1/sellers")).not.toContain("aria-current");
});

describe("espera no painel do vendedor", () => {
  it("mostra a estrutura neutra até validar a conta", () => {
    const html = renderInbox("/vendedor/solicitacoes", true, "session");
    expect(html).toContain('<span class="sr-only">Preparando o painel do vendedor</span>');
    expect(html).toContain("motion-reduce:animate-none");
    expect(html).not.toContain('href="/vendedor/notificacoes"');
    expect(html).not.toContain("AR756");
  });

  it("reserva o espaço da lista na entrada legada", () => {
    const html = renderInbox("/vendedor", null);
    expect(html).toContain("Escolha o espaço");
    expect(html).toContain('<span class="sr-only">Buscando espaços disponíveis</span>');
    expect(html).toContain("motion-reduce:animate-none");
  });

  it("reserva o espaço da lista na entrada legada", () => {
    const html = renderInbox("/vendedor", null);
    expect(html).toContain("Escolha o espaço");
    expect(html).toContain('<span class="sr-only">Buscando espaços disponíveis</span>');
    expect(html).toContain("motion-reduce:animate-none");
  });

  it.each([
    ["/vendedor", "Buscando seus espaços", 'aria-label="Buscar pelo nome da casa"'],
    ["/vendedor/procurar-espacos", "Buscando espaços", "Capacidade mínima"],
    ["/vendedor/procurar-espacos/casa", "Buscando dados do perfil", "Voltar para a busca"],
    ["/vendedor/solicitacoes", "Buscando propostas", 'aria-label="Solicitações do vendedor"'],
    ["/vendedor/solicitacoes/application-1", "Buscando dados da proposta", "Voltar para Solicitações"],
    ["/vendedor/notificacoes", "Buscando notificações", 'value="unread"'],
    ["/vendedor/perfil", "Buscando preferências", "Meu perfil"],
  ])("preserva o contexto de %s enquanto busca os dados", (path, label, context) => {
    const html = renderInbox(path, true, "content");
    expect(html).toContain(context);
    expect(html).toMatch(new RegExp(`class="sr-only">${label}</span>`));
    expect(html).toContain("motion-reduce:animate-none");
    expect(html).not.toMatch(/<p[^>]*>\s*(Carregando|Buscando)/i);
  });

  it.each([
    ["/vendedor/solicitacoes", "AR756", "Buscando mais propostas"],
    ["/vendedor/notificacoes", "Acordo concluído", "Buscando mais notificações"],
  ])("mantém os resultados de %s durante a paginação", (path, item, label) => {
    const html = renderInbox(path, true, "next");
    expect(html.indexOf(item)).toBeGreaterThan(0);
    expect(html).toContain(label);
    expect(html).toContain('disabled="">Carregar mais');
    expect(html).toContain("motion-reduce:animate-none");
  });
});
