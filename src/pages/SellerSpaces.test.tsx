import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { SellerSpace } from "@/lib/seller-marketplace";
import { SellerIndicationQr, SellerSpacesList, visibleSellerSpaces } from "./SellerSpaces";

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
  const html = renderToStaticMarkup(<SellerIndicationQr link={link} venueName="AR756" />);

  expect(html).toContain("<canvas");
  expect(html).toContain('width="768"');
  expect(html).toContain('aria-label="QR Code do formulário de orçamento de AR756"');
  expect(html).toContain("Baixar QR Code");
  expect(html).toContain("Imprimir");
  expect(html).not.toContain("<input");
  expect(html).toContain("Copiar link");
  expect(html).not.toContain(link);
});
