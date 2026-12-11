import { readFileSync } from "node:fs";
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

  it("o cadastro novo substitui a lista", () => {
    const page = readFileSync("src/pages/VenueSellers.tsx", "utf8");
    const list = page.indexOf("list.items.map");
    const form = page.indexOf("form={creating && canManage");
    expect(page).toContain("AnimatedFormSwitcher");
    expect(page).toContain("showForm={creating && canManage}");
    expect(page).toContain("onCancel={() => setCreating(false)}");
    expect(page).toContain('canManage && <Button onClick={() => setCreating(true)}>Novo vendedor</Button>');
    expect(page).not.toContain("Fechar cadastro");
    expect(list).toBeGreaterThan(-1);
    expect(form).toBeGreaterThan(list);
  });

  it("a edicao substitui a ficha e fecha ao sair", () => {
    const page = readFileSync("src/pages/VenueSellers.tsx", "utf8");
    const open = page.indexOf('onClick={() => setEditing(true)}>Editar vendedor</Button>');
    const swap = page.indexOf("showForm={editing && canManage}");
    expect(open).toBeGreaterThan(-1);
    expect(swap).toBeGreaterThan(-1);
    expect(page.indexOf("seller={current}")).toBeGreaterThan(swap);
    expect(page).toContain("onCancel={() => setEditing(false)}");
    expect(page).toContain("onSave={(item) => { setSeller(item); setEditing(false); }}");
    expect(page).not.toContain("onSave={setSeller}");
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
