import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  incentiveCountLabel,
  incentiveEmptyCopy,
  incentiveSummary,
  incentiveSummaryCards,
  visibleIncentives,
} from "./seller-incentives-list";

const offers = [
  { id: "1", name: "Alta temporada", partnershipId: null, rentalCategoryId: "cat-a" },
  { id: "2", name: "Fim de semana", partnershipId: "seller-1", rentalCategoryId: "cat-b" },
  { id: "3", name: "Corporativo", partnershipId: "seller-2", rentalCategoryId: "cat-a" },
];

describe("lista de incentivos", () => {
  it("os cartões contam a lista vigente e ficam em travessão sem dados", () => {
    expect(incentiveSummaryCards(null)).toEqual({ total: "—", house: "—", one: "—" });
    expect(incentiveSummaryCards(incentiveSummary(offers))).toEqual({ total: "3", house: "1", one: "2" });
    expect(incentiveSummaryCards(incentiveSummary([]))).toEqual({ total: "0", house: "0", one: "0" });
  });

  it("busca, alcance e categoria recortam a tabela e não os cartões", () => {
    expect(visibleIncentives(offers, { searchTerm: "  temporada ", reach: "all", categoryId: "" })).toEqual([offers[0]]);
    expect(visibleIncentives(offers, { searchTerm: "", reach: "house", categoryId: "" })).toEqual([offers[0]]);
    expect(visibleIncentives(offers, { searchTerm: "", reach: "one", categoryId: "cat-a" })).toEqual([offers[2]]);
    expect(visibleIncentives(offers, { searchTerm: "inexistente", reach: "all", categoryId: "" })).toEqual([]);
    expect(incentiveSummary(offers).total).toBe(3);
  });

  it("a contagem e o vazio usam o texto da aba", () => {
    expect(incentiveCountLabel(1)).toBe("1 oferta");
    expect(incentiveCountLabel(3)).toBe("3 ofertas");
    expect(incentiveEmptyCopy(0)).toBe("Cadastre uma categoria em Metas e Preços para publicar uma oferta.");
    expect(incentiveEmptyCopy(2)).toBe("Nenhum incentivo publicado.");
  });

  it("a aba substitui o bloco da lista de vendedores", () => {
    const list = readFileSync("src/pages/VenueSellers.tsx", "utf8");
    const page = readFileSync("src/pages/VenueSellerIncentives.tsx", "utf8");
    const tabs = readFileSync("src/components/sellers/seller-market-scope.tsx", "utf8");
    const app = readFileSync("src/App.tsx", "utf8");
    expect(list).not.toContain("VenueSellerIncentives");
    expect(page).toContain('title="Incentivos"');
    expect(page).toContain("Gerencie ofertas de comissão do espaço");
    expect(tabs).toContain('label: "Incentivos"');
    expect(tabs).toContain("/incentivos");
    const incentivesRoute = app.indexOf('path="/venue/:id/sellers/incentivos"');
    const sellerRoute = app.indexOf('path="/venue/:id/sellers/:sellerId"');
    expect(incentivesRoute).toBeGreaterThan(-1);
    expect(sellerRoute).toBeGreaterThan(incentivesRoute);
  });
});
