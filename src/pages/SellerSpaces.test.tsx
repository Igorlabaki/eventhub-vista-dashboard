import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SellerSpace } from "@/lib/seller-marketplace";
import { SellerDiscoveryPreferences, SellerIndicationQr, SellerSpacesList, visibleSellerSpaces } from "./SellerSpaces";

const houses: SellerSpace[] = [
  { venueId: "venue-1", name: "AR756", slogan: "O OASIS URBANO" },
  { venueId: "venue-2", name: "Logan", slogan: "Casa de praia" },
];

function render(query: string, spaces: SellerSpace[] = houses) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <SellerSpacesList spaces={spaces} query={query} onQueryChange={() => undefined} />
    </MemoryRouter>,
  );
}

describe("lista de espaços do vendedor", () => {
  it("mostra a busca e os cartões, sem KPI", () => {
    const html = render("");
    expect(html).toContain("rounded-3xl");
    expect(html).toContain('aria-label="Buscar pelo nome da casa"');
    expect(html).toContain('aria-label="Abrir AR756"');
    expect(html).toContain('aria-label="Abrir Logan"');
    expect(html).not.toContain("Já carregadas");
    expect(html).not.toContain("Nenhuma casa combina com o texto.");
  });

  it("a busca esconde a casa que não combina", () => {
    const html = render("logan");
    expect(visibleSellerSpaces(houses, "  LOGAN ")).toEqual([houses[1]]);
    expect(html).toContain('aria-label="Abrir Logan"');
    expect(html).not.toContain('aria-label="Abrir AR756"');
    expect(html).not.toContain("Nenhuma casa combina com o texto.");
  });

  it("sem combinação, a frase fica no lugar da grade", () => {
    const html = render("inexistente");
    expect(html).toContain("Nenhuma casa combina com o texto.");
    expect(html).not.toContain('aria-label="Abrir AR756"');
    expect(html).not.toContain('aria-label="Abrir Logan"');
  });
});

it("mostra o QR Code com download, impressão e cópia sem exibir o endereço", () => {
  const link = "https://example.test/espaco/AR756/formulario?indicacao=codigo-publico";
  const linkTreeUrl = "https://example.test/espaco/AR756/links?indicacaoLinktree=codigo-publico";
  const html = renderToStaticMarkup(<SellerIndicationQr link={link} linkTreeUrl={linkTreeUrl} venueName="AR756" />);

  expect(html).toContain("<canvas");
  expect(html).toContain('width="768"');
  expect(html).toContain('aria-label="QR Code do formulário de orçamento de AR756"');
  expect(html).toContain("Baixar QR Code");
  expect(html).toContain("Imprimir");
  expect(html).not.toContain("<input");
  expect(html).toContain("Copiar link");
  expect(html).toContain("Copiar Linktree</button>");
  expect(html).not.toContain(link);
  expect(html).not.toContain(linkTreeUrl);
  expect(renderToStaticMarkup(<SellerIndicationQr link={link} venueName="AR756" />)).not.toContain("Copiar Linktree");
});

vi.mock("@/components/sellers/seller-market-scope", () => ({
  SellerMarketFrame: ({ children }: { children: React.ReactNode }) => children,
  useSellerMarketScope: () => ({ key: ["venue-seller-market", "venue-1"], canManage: true }),
}));

it("mostra um único toggle de Linktree nas preferências da casa", () => {
  const client = new QueryClient();
  client.setQueryData(["venue-seller-market", "venue-1", "publication"], {
    version: 1, acceptingApplications: true, shareMetrics: false, shareSellerMetrics: false,
    linkTreeEnabled: true, eventTypes: null, rentalRange: null,
  });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <SellerDiscoveryPreferences side="VENUE" />
    </QueryClientProvider>,
  );
  expect(html.match(/role="switch"/g)).toHaveLength(4);
  expect(html).toContain("Liberar o Linktree da casa para todos os vendedores ativos");
  expect(html).toMatch(/role="switch" aria-checked="true"[^>]*id="[^"]+-link-tree"/);
  expect(html).toContain("Salvar preferências");
  expect(html).not.toContain("Buscar vendedor");
  expect(html).not.toContain("Selecione um vendedor");
});
