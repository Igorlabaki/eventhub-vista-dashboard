import { describe, expect, it } from "vitest";
import { publicVenueSellerShareUrl } from "@/lib/public-venue-presentation";
import { applySellerListStatus, sellerCadastroShareUrl, sellerSummaryCards } from "./seller-list";
import { settleCommittedText } from "./list-filter-text";

describe("lista de vendedores", () => {
  it("cards sem resumo ficam em travessao e nao dependem das linhas", () => {
    expect(sellerSummaryCards(null)).toEqual({ total: "—", active: "—", inactive: "—" });
    expect(sellerSummaryCards(undefined)).toEqual({ total: "—", active: "—", inactive: "—" });
    expect(sellerSummaryCards({ total: 4, active: 1, inactive: 3 })).toEqual({
      total: "4",
      active: "1",
      inactive: "3",
    });
  });

  it("situacao e texto cometido voltam para a primeira pagina", () => {
    expect(applySellerListStatus({ status: "all", page: 3, searchTerm: "ana" }, "active")).toEqual({
      status: "active",
      page: 1,
      searchTerm: "ana",
    });
    expect(applySellerListStatus({ status: "active", page: 3 }, "active")).toEqual({ status: "active", page: 3 });
    expect(settleCommittedText({ searchTerm: "", page: 4, status: "all" }, "marina")).toMatchObject({
      searchTerm: "marina",
      page: 1,
    });
  });

  it("sem nome da casa o clique nao monta o link", () => {
    expect(sellerCadastroShareUrl(null, "venue-1", null)).toBeNull();
    expect(sellerCadastroShareUrl({ id: "outra", name: "AR756" }, "venue-1", null)).toBeNull();
    expect(sellerCadastroShareUrl({ id: "venue-1", name: "  " }, "venue-1", null)).toBeNull();
    expect(sellerCadastroShareUrl({ id: "venue-1", name: "AR756" }, "venue-1", "www.casa.com")).toBe(
      publicVenueSellerShareUrl("AR756", "www.casa.com"),
    );
  });
});
