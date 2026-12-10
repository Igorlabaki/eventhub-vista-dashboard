import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PartnerOriginChip } from "@/components/proposal/PartnerOriginSeal";
import { applyPartnerOrigin, clearPartnerOrigin, partnerContactQuery, partnerRateLabel } from "@/lib/partner-origin";
import { budgetListFilterDefaults } from "@/lib/budget-list-filter";

describe("C11 filtro de origem", () => {
  it("limpar o filtro volta a pagina e tira o parceiro da consulta", () => {
    const filtered = applyPartnerOrigin(
      { ...budgetListFilterDefaults(), page: 4 },
      { name: "Marina", contactId: "c1" },
    );
    expect(filtered.page).toBe(1);
    expect(partnerContactQuery(true, filtered.partnerContactId)).toBe("c1");
    expect(filtered.partnerName).toBe("Marina");

    const cleared = clearPartnerOrigin({ ...filtered, page: 3 });
    expect(cleared.page).toBe(1);
    expect(cleared.partnerContactId).toBe("");
    expect(partnerContactQuery(true, cleared.partnerContactId)).toBeUndefined();
    expect(partnerContactQuery(false, "c1")).toBeUndefined();
  });

  it("o chip nomeia a origem e a taxa so existe quando a leitura financeira veio", () => {
    const html = renderToStaticMarkup(<PartnerOriginChip name="Marina" onClear={() => {}} />);
    expect(html).toContain("Origem: Marina");
    expect(html).toContain("Limpar origem");
    expect(html).toContain("flex-wrap");
    expect(html).toContain("max-w-full");
    expect(partnerRateLabel(1000)).toBe("Taxa 10%");
    expect(partnerRateLabel(undefined)).toBeNull();
  });

  it("a pagina publica e a lista de fornecedores indicados nao carregam o selo interno", () => {
    const root = resolve(__dirname, "..");
    const publicPage = readFileSync(resolve(root, "pages/ProposalView.tsx"), "utf8");
    const suppliers = readFileSync(resolve(root, "pages/SendSuppliers.tsx"), "utf8");
    const indicated = readFileSync(resolve(root, "components/proposal/IndicatedPartnersTable.tsx"), "utf8");
    for (const source of [publicPage, suppliers, indicated]) {
      expect(source).not.toContain("PartnerOriginSeal");
      expect(source).not.toContain("Indicado por");
      expect(source).not.toContain("getProposalReferral");
    }
  });
});