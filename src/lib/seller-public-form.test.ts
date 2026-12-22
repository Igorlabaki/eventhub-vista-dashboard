import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sellerPublicDraft, sellerPublicSignupPath } from "./seller-public-form";

const draft = {
  legalName: "Marina Souza Lima",
  name: "",
  whatsapp: "11988887777",
  email: "",
  pix: "marina@pix.test",
  document: "123.456.789-09",
  otherHolder: false,
  holderName: "",
};

describe("cadastro público do vendedor", () => {
  it("o corpo não leva comissão, ativação nem parceiro", () => {
    const result = sellerPublicDraft(draft);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.body).toEqual({
      legalName: "Marina Souza Lima",
      name: "",
      whatsapp: "11988887777",
      email: null,
      pix: "marina@pix.test",
      document: "123.456.789-09",
      holderName: null,
    });
    expect(result.body).not.toHaveProperty("enabled");
    expect(result.body).not.toHaveProperty("rateBps");
    expect(result.body).not.toHaveProperty("partnerContactId");
  });

  it("o endereço do envio não carrega PIX nem documento", () => {
    const path = sellerPublicSignupPath("AR756");
    expect(path).toBe("/venues/AR756/sellers/public");
    expect(path).not.toContain("marina@pix.test");
    expect(sellerPublicSignupPath("Casa Norte")).toBe("/venues/Casa%20Norte/sellers/public");
  });

  it("a página confirma o cadastro, mostra duplicata e não pede gestão", () => {
    const page = readFileSync("src/pages/SellerPublicForm.tsx", "utf8");
    expect(page).toContain("Cadastro de Vendedor");
    expect(page).toContain("sellerPublicDraft");
    expect(page).toContain("sellerPublicSignupPath");
    expect(page).toContain("Já existe um cadastro com estes dados.");
    expect(page).toContain('title: "Cadastro realizado!"');
    expect(page).toContain("notifySuccess({");
    expect(page).toContain("notifyError(response?.status");
    expect(page).not.toMatch(/rateBps|partnerContactId|Comissão|Aceitar novas indicações|Vincular parceiro/);
    const list = readFileSync("src/pages/VenueSellers.tsx", "utf8");
    expect(list).toContain('item.enabled ? "Ativo" : "Inativo"');
  });
});
