import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { SellerSpace } from "@/lib/seller-marketplace";
import { SellerSpaceCard } from "./SellerSpaceCard";

const space: SellerSpace = {
  venueId: "venue-1",
  name: "AR756",
  logoUrl: "https://cdn.example/ar756.webp",
  slogan: "O OASIS URBANO",
  proposalPrimaryColor: "#111315",
  proposalSecondaryColor: "#ffffff",
  proposalTextColor: "#f7f7f5",
};

function render(value: SellerSpace = space) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <SellerSpaceCard space={value} />
    </MemoryRouter>,
  );
}

describe("card do espaço do vendedor", () => {
  it("usa cores, logo e slogan, e abre o espaço", () => {
    const html = render();
    expect(html).toContain("background-color:#111315;color:#f7f7f5");
    expect(html).toContain('src="https://cdn.example/ar756.webp"');
    expect(html).toContain('alt=""');
    expect(html).toContain("O OASIS URBANO");
    expect(html).toContain('href="/vendedor/venue-1"');
    expect(html).toContain('aria-label="Abrir AR756"');
    expect(html).toContain("cursor-pointer");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("Abrir espaço");
    expect(html).not.toContain(">AR756<");
  });

  it("nao mostra a proxima data nem o evento", () => {
    const html = render();
    expect(html).not.toContain("Próxima data");
    expect(html).not.toContain("Nenhuma data agendada");
  });

  it("sem logo mostra o nome, e slogan em branco some", () => {
    const html = render({
      venueId: "venue-2",
      name: "Guaeca House",
      logoUrl: null,
      slogan: "   ",
    });
    expect(html).toContain(">Guaeca House<");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("whitespace-pre-line");
    expect(html).toContain('href="/vendedor/venue-2"');
    expect(html).not.toContain("<button");
  });
});
