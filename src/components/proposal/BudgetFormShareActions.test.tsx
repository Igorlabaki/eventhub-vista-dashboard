import { readFileSync } from "fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BudgetFormShareActions } from "@/components/proposal/BudgetFormShareActions";
import { LinkTreeQr } from "@/components/venue/LinkTreeShareActions";
import { publicVenueBudgetFormShareUrl } from "@/lib/public-venue-presentation";

describe("compartilhar o formulario de orcamento", () => {
  it("poe copiar e QR no mesmo espaco, com o codigo no mesmo link", () => {
    const url = publicVenueBudgetFormShareUrl("AR756", "www.casa.com");
    const html = renderToStaticMarkup(<BudgetFormShareActions url={url} />);
    expect(html).toContain(">Copiar link<");
    expect(html).toContain(">QR code<");
    expect(html).toContain(`data-form-url="${url}"`);

    const source = readFileSync("src/components/proposal/BudgetFormShareActions.tsx", "utf8");
    expect(source).toContain("<LinkTreeQr url={url} />");
    const qr = renderToStaticMarkup(<LinkTreeQr url={url} />);
    expect(qr).toContain(`data-link="${url}"`);

    const page = readFileSync("src/pages/VenueBudgets.tsx", "utf8");
    expect(page).toContain("BudgetFormShareActions url={publicVenueBudgetFormShareUrl(selectedVenue.name, shareHost)}");
  });
});
