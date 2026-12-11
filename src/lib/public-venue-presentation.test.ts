import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  PUBLIC_VENUE_PRESENTATION_PATTERN,
  publicVenueBudgetFormShareUrl,
  publicVenueCrewShareUrl,
  publicVenuePartnerShareUrl,
  publicVenueSellerShareUrl,
  publicVenuePresentationPath,
  publicVenuePresentationShareUrl,
  venueIdForPublicForm,
} from "@/lib/public-venue-presentation";

const house = { id: "8159e209-0057-4df3-ae72-855363c3b84e", name: "AR756" };

describe("public venue presentation", () => {
  it("abre o link na base de producao, com o nome do espaco", () => {
    expect(publicVenuePresentationShareUrl).toHaveLength(1);
    expect(publicVenuePresentationShareUrl("AR756")).toBe(
      "https://event-hub-dashboard.vercel.app/espaco/AR756/apresentacao",
    );
    expect(publicVenuePresentationShareUrl("Casa Norte")).toBe(
      "https://event-hub-dashboard.vercel.app/espaco/Casa%20Norte/apresentacao",
    );
    expect(publicVenuePresentationShareUrl("AR756")).not.toContain("localhost");
    expect(publicVenuePresentationPath("AR756")).toBe("/espaco/AR756/apresentacao");
    expect(PUBLIC_VENUE_PRESENTATION_PATTERN).toBe("/espaco/:id/apresentacao");
  });

  it("copia o formulario com o mesmo nome e codifica espaco", () => {
    expect(publicVenueBudgetFormShareUrl("AR756")).toBe(
      "https://event-hub-dashboard.vercel.app/espaco/AR756/formulario",
    );
    expect(publicVenueBudgetFormShareUrl("Casa Norte")).toBe(
      "https://event-hub-dashboard.vercel.app/espaco/Casa%20Norte/formulario",
    );
    expect(publicVenuePresentationShareUrl("AR756", "www.casa.com")).toBe("https://www.casa.com/apresentacao");
    expect(publicVenueBudgetFormShareUrl("AR756", "www.casa.com")).toBe("https://www.casa.com/formulario");
    expect(publicVenueBudgetFormShareUrl("AR756", null, "casa-y")).toBe(
      "https://event-hub-dashboard.vercel.app/espaco/AR756/formulario?indicacao=casa-y",
    );
    expect(publicVenueBudgetFormShareUrl("AR756", "www.casa.com", "casa-y")).toBe(
      "https://www.casa.com/formulario?indicacao=casa-y",
    );
    expect(publicVenuePartnerShareUrl("AR756", "www.casa.com")).toBe("https://www.casa.com/parceiro");
    expect(publicVenueCrewShareUrl("AR756", "www.casa.com")).toBe("https://www.casa.com/colaborador");
    expect(publicVenueSellerShareUrl("AR756")).toBe("https://event-hub-dashboard.vercel.app/espaco/AR756/vendedor");
    expect(publicVenueSellerShareUrl("Casa Norte")).toBe("https://event-hub-dashboard.vercel.app/espaco/Casa%20Norte/vendedor");
    expect(publicVenueSellerShareUrl("AR756", "www.casa.com")).toBe("https://www.casa.com/vendedor");
  });

  it("mantem os cinco caminhos novos no nome e os enderecos velhos registrados", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    for (const path of ["apresentacao", "formulario", "regras", "parceiro", "colaborador"]) {
      expect(app).toContain(`path="/espaco/:id/${path}"`);
    }
    expect(app).toContain('path="/venue/:id/form"');
    expect(app).toContain('path="/venue/:id/apresentacao"');
    expect(app).toContain('path="/venue/:id/rules/view"');
    expect(app).toContain('path="/venue/:id/partner-form"');
    expect(app).toContain('path="/venue/:id/crew-form"');
    const contacts = readFileSync("src/pages/VenueContacts.tsx", "utf8");
    expect(app).toContain('path="/espaco/:id/vendedor"');
    expect(readFileSync("src/lib/axios.ts", "utf8")).toContain("'/espaco/:id/vendedor'");
    expect(readFileSync("src/hooks/useBootstrapUser.ts", "utf8")).toContain("'/espaco/:id/vendedor'");
    expect(readFileSync("src/components/venue/VenueDomainBlock.tsx", "utf8")).toContain('"/vendedor"');
    const sellers = readFileSync("src/pages/VenueSellers.tsx", "utf8");
    expect(sellers).toContain("sellerCadastroShareUrl");
    expect(sellers).toContain("Link para cadastro de vendedor");
    expect(sellers).not.toContain("venue?.id === venueId && venue.name &&");
    expect(sellers).toContain("canManage && <Button");
    expect(readFileSync("src/lib/seller-list.ts", "utf8")).toContain("publicVenueSellerShareUrl");
    expect(contacts).toContain("publicVenuePartnerShareUrl");
    expect(contacts).toContain("publicVenueCrewShareUrl");
    expect(contacts).not.toContain("partner-form");
  });

  it("o formulario grava o id real quando a url traz o nome ou o uuid", () => {
    expect(venueIdForPublicForm("AR756", house)).toBe(house.id);
    expect(venueIdForPublicForm(house.id, house)).toBe(house.id);
    expect(venueIdForPublicForm("Outra casa", house)).toBeNull();
    expect(venueIdForPublicForm("AR756", null)).toBeNull();
  });
});
