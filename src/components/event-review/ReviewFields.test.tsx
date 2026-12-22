import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReviewFields } from "./ReviewFields";
import { matchesPublicRoute } from "@/lib/public-routes";

describe("formulário público de avaliação", () => {
  it("renderiza os três tipos e mantém uma seleção Não", () => {
    const markup = renderToStaticMarkup(<ReviewFields questions={[
      { revisionId: "overall", title: "Experiência geral", type: "rating", required: true },
      { revisionId: "mount", title: "Montagem conforme o combinado?", type: "binary", required: false },
      { revisionId: "comment", title: "O que poderíamos melhorar?", type: "text", required: false },
    ]} values={{ mount: false, comment: "Mais sinalização" }} onChange={() => undefined} />);
    expect(markup.match(/name="review-overall"/g)).toHaveLength(5);
    expect(markup).toMatch(/name="review-mount"[^>]*checked=""[^>]*value="false"|name="review-mount"[^>]*value="false"[^>]*checked=""/);
    expect(markup).toContain("Mais sinalização");
    expect(matchesPublicRoute("/avaliacao/convite-ficticio")).toBe(true);
    expect(matchesPublicRoute("/venue/espaco-ficticio/avaliacao")).toBe(false);
  });
});
