import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { applyPartnerOrigin, clearPartnerOrigin } from "@/lib/partner-origin";
import { takePortalFragment } from "@/lib/partner-portal-fragment";
import { publicVenueBudgetFormShareUrl } from "@/lib/public-venue-presentation";

describe("fluxo separado de vendedores", () => {
  it("usa o id comercial no filtro mesmo sem vínculo e permite limpar a origem", () => {
    const origin = { name: "Marina", sellerId: "seller-1", contactId: null };
    const selected = applyPartnerOrigin({ partnerContactId: "", partnerName: "", page: 3 }, origin);
    expect(selected).toMatchObject({ sellerId: "seller-1", partnerContactId: "", partnerName: "Marina", page: 1 });
    expect(clearPartnerOrigin(selected)).toMatchObject({ sellerId: undefined, partnerName: "", page: 1 });
  });

  it("remove só o segredo do painel e mantém o identificador no formulário existente", () => {
    const history = { replaceState: vi.fn() };
    const secret = takePortalFragment({ pathname: "/espaco/Casa/painel-vendedor", search: "", hash: "#k=segredo-local" }, history);
    expect(secret).toBe("segredo-local");
    expect(history.replaceState).toHaveBeenCalledWith(null, "", "/espaco/Casa/painel-vendedor");
    const url = new URL(publicVenueBudgetFormShareUrl("Casa", null, "marina"));
    expect(url.pathname).toBe("/espaco/Casa/formulario");
    expect(url.searchParams.get("indicacao")).toBe("marina");
    expect(url.hash).toBe("");
  });

  it("mantém Contatos sem controles comerciais e protege a rota nova", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain('path="/venue/:id/sellers"');
    expect(app).toContain('requiredPermission="VIEW_VENUE_SELLERS"');
    expect(app).toContain('path="/formulario"');
    expect(readFileSync("src/components/venue/VenueNav.tsx", "utf8")).toContain("Vendedores: BadgePercent");
    expect(readFileSync("src/components/contact/contact-form.tsx", "utf8")).not.toContain("<PartnerSettings");
  });
});
