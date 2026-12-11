import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sellerAccessFailure } from "./seller-access-failure";

function rejected(body: unknown) {
  return { response: { data: body } };
}

describe("falha ao emitir acesso do vendedor", () => {
  it("segredo já gravado pede a troca com a frase da API", () => {
    expect(sellerAccessFailure(rejected({
      message: "Confirme a troca do acesso.",
      code: "CONFIRM_ROTATION",
    }))).toEqual({
      message: "Confirme a troca do acesso.",
      confirmRotation: true,
    });
  });

  it("outra recusa mostra a frase da API e não abre a troca", () => {
    expect(sellerAccessFailure(rejected({
      message: "Atualize a ficha e tente de novo.",
      code: "STALE_VERSION",
    }))).toEqual({
      message: "Atualize a ficha e tente de novo.",
      confirmRotation: false,
    });
  });

  it("frase com link ou segredo não aparece", () => {
    const leaked = sellerAccessFailure(rejected({
      message: "https://event-hub-dashboard.vercel.app/espaco/Casa/painel-vendedor#k=segredo",
      code: "CONFIRM_ROTATION",
    }));
    expect(leaked.confirmRotation).toBe(true);
    expect(leaked.message).toBe("Confirme a troca do acesso.");
    expect(leaked.message).not.toContain("segredo");
    expect(sellerAccessFailure(rejected({ message: "token vazou" })).message).toBe(
      "Não foi possível alterar o acesso. Atualize a página e tente novamente.",
    );
  });

  it("sem frase da API mantém o aviso curto", () => {
    expect(sellerAccessFailure(new Error("network")).message).toBe(
      "Não foi possível alterar o acesso. Atualize a página e tente novamente.",
    );
  });

  it("o bloco pede a troca e não descarta a frase", () => {
    const page = readFileSync("src/components/sellers/SellerPortalAccess.tsx", "utf8");
    const issue = page.slice(page.indexOf("async function mutate"), page.indexOf("async function togglePreview"));
    expect(issue).toContain("sellerAccessFailure");
    expect(issue).toContain('if (failure.confirmRotation) setConfirm("rotate")');
    expect(issue).not.toContain("catch {");
  });
});
