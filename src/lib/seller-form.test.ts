import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sellerDraft, type SellerDraft } from "./seller-form";

const draft: SellerDraft = {
  name: "",
  legalName: "Marina Souza Lima",
  whatsapp: "11988887777",
  email: "",
  pix: "marina@example.com",
  document: "123.456.789-09",
  otherHolder: false,
  holderName: "",
  linkPartner: false,
  contactId: "",
  rate: "10",
  active: true,
};

describe("ficha de pagamento do vendedor", () => {
  it("salvar sem chave não produz payload", () => {
    const result = sellerDraft({ ...draft, pix: "  " });
    expect(result.ok).toBe(false);
  });

  it("ativar sem e-mail não produz payload", () => {
    const result = sellerDraft(draft);
    expect(result.ok).toBe(false);
    if (result.ok !== false) return;
    expect(result.message).toBe("Informe o e-mail para ativar o vendedor.");
    expect(sellerDraft({ ...draft, active: false }).ok).toBe(true);
  });

  it("exige comissão padrão no cadastro e aceita zero explícito", () => {
    expect(sellerDraft({ ...draft, rate: "", active: false }).ok).toBe(false);
    expect(sellerDraft({ ...draft, rate: "0", active: false })).toMatchObject({ ok: true, payload: { rateBps: 0 } });
  });

  it("titular oculto envia nulo e nome na lista vazio segue vazio", () => {
    const result = sellerDraft({ ...draft, email: "marina@gmail.com" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload.holderName).toBeNull();
    expect(result.payload.name).toBe("");
    expect(result.payload.legalName).toBe("Marina Souza Lima");
  });

  it("titular marcado e vazio não produz payload", () => {
    expect(sellerDraft({ ...draft, otherHolder: true, holderName: " " }).ok).toBe(false);
    const named = sellerDraft({ ...draft, email: "marina@gmail.com", otherHolder: true, holderName: "João Titular" });
    expect(named.ok).toBe(true);
    if (!named.ok) return;
    expect(named.payload.holderName).toBe("João Titular");
  });

  it("a lista não renderiza chave nem documento", () => {
    const page = readFileSync("src/pages/VenueSellers.tsx", "utf8");
    const listStart = page.indexOf("list.items.map");
    const list = page.slice(listStart, page.indexOf("ProposalListPager", listStart));
    expect(list).toContain("item.name");
    expect(list).not.toMatch(/pix|document|whatsapp|legalName|holderName/);
    const saveStart = page.indexOf("async function save");
    const save = page.slice(saveStart, page.indexOf("return (", saveStart));
    expect(save.indexOf("sellerDraft")).toBeGreaterThan(-1);
    expect(save.indexOf("sellerDraft")).toBeLessThan(save.indexOf("sellerService"));
    expect(save).toContain("if (ready.ok === false)");
  });
});
