import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { resolvePriceDecision, usePriceConfirmation } from "./ProposalPriceConfirmation";

const prices = { savedCents: 480000, proposedCents: 530000, manual: false };

function Preview({ same = false }) {
  const { prompt, pending } = usePriceConfirmation("proposal", same ? { ...prices, proposedCents: prices.savedCents } : prices);
  return <>{prompt}<button disabled={pending}>Atualizar</button></>;
}

describe("confirmação do preço", () => {
  it("mostra os dois totais sem seleção e bloqueia Atualizar", () => {
    const html = renderToStaticMarkup(<Preview />);
    expect(html).toContain("4.800,00");
    expect(html).toContain("5.300,00");
    expect(html.match(/type="radio"/g)).toHaveLength(2);
    expect(html).not.toContain("checked");
    expect(html).toContain("<button disabled");
  });

  it("dispensa a pergunta quando os centavos coincidem", () => {
    expect(renderToStaticMarkup(<Preview same />)).toBe("<button>Atualizar</button>");
  });

  it.each(["keep", "apply"] as const)("aceita %s apenas para a comparação respondida", action => {
    const answer = { key: "anterior", action };
    expect(resolvePriceDecision("anterior", prices, answer)).toEqual({ ...prices, action });
    expect(resolvePriceDecision("nova", { ...prices, proposedCents: 530001 }, answer)).toBeUndefined();
    expect(resolvePriceDecision(null, null, answer)).toBeUndefined();
  });
});
