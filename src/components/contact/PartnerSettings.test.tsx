import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PartnerSettingsView } from "./PartnerSettings";
import { publicVenuePartnerShareUrl } from "@/lib/public-venue-presentation";
import {
    formatRatePercent,
    parseRatePercent,
    partnerPortalLink,
    rateForSave,
    showPartnerCommission,
} from "@/types/partner";

const noop = () => undefined;

const view = {
    visible: true,
    loading: false,
    card: {
        enabled: true,
        rateBps: 1000,
        version: 4,
        hasAccess: true,
        publicCode: "codigo-publico",
    },
    rateText: "10",
    enabled: true,
    portalLink: "http://localhost:8080/espaco/AR756/painel-parceiro?parceiro=contato-1",
    copyMode: "idle" as const,
    feedback: null,
    onRate: noop,
    onEnabled: noop,
    onSave: noop,
    onCopy: noop,
};

describe("comissão na ficha", () => {
    it("C29: cadastro geral e equipe não ganham a ação de gestão", () => {
        expect(publicVenuePartnerShareUrl("AR756", "www.casa.com")).toBe("https://www.casa.com/parceiro");
        expect(showPartnerCommission("TEAM_MEMBER", true)).toBe(false);
        expect(showPartnerCommission("SUPPLIER", false)).toBe(false);
        expect(showPartnerCommission("SUPPLIER", true)).toBe(true);
        expect(renderToStaticMarkup(<PartnerSettingsView {...view} visible={false} />)).toBe("");
    });

    it("reabrir a ficha não revela o segredo anterior", () => {
        const html = renderToStaticMarkup(<PartnerSettingsView {...view} />);
        expect(html).toContain("codigo-publico");
        expect(html).toContain("Copiar link");
        expect(html).toContain("?parceiro=contato-1");
        expect(html).toContain("não entra na conta dele");
        expect(html).not.toContain("Gerar acesso");
        expect(html).not.toContain("Trocar acesso");
        expect(html).not.toContain("Revogar acesso");
        expect(html).not.toContain("#k=");
        expect(html).not.toContain("EXEMPLO");
        expect(html).not.toContain("secret");
    });

    it("o link fixo não muda ao desligar e a cópia manual mostra o endereço", () => {
        const link = partnerPortalLink("Casa Norte", "contato-1", "https://casa.test");
        expect(link).toBe("https://casa.test/espaco/Casa%20Norte/painel-parceiro?parceiro=contato-1");
        expect(link).not.toContain("#k=");
        expect(link).not.toContain("codigo-publico");
        const off = renderToStaticMarkup(<PartnerSettingsView {...view} enabled={false} portalLink={link} />);
        const on = renderToStaticMarkup(<PartnerSettingsView {...view} enabled portalLink={link} />);
        expect(off).toContain(link);
        expect(on).toContain(link);
        const manual = renderToStaticMarkup(
            <PartnerSettingsView {...view} portalLink={link} copyMode="manual" />,
        );
        expect(manual).toContain("Selecione o link e copie");
        expect(manual).toContain("aria-label=\"Link do parceiro\"");
    });

    it("taxa inválida não passa e zero explícito passa", () => {
        expect(parseRatePercent("-1").ok).toBe(false);
        expect(parseRatePercent("100.01").ok).toBe(false);
        expect(parseRatePercent("10.555").ok).toBe(false);
        expect(rateForSave(true, "").ok).toBe(false);
        expect(rateForSave(true, "0")).toEqual({ ok: true, rateBps: 0 });
        expect(rateForSave(false, "")).toEqual({ ok: true, rateBps: null });
        expect(formatRatePercent(1050)).toBe("10.5");
    });
});
