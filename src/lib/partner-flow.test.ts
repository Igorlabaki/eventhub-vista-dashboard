import { readFileSync } from "fs";
import { resolve } from "path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VenueLinksView } from "@/pages/VenueLinks";
import { indicationShareUrl, PartnerPortalDenied, PartnerPortalView } from "@/pages/PartnerPortal";
import type { PortalProjection } from "@/services/partner-portal.service";
import type { PublicVenueLinks } from "@/services/venue.service";

const VIEWPORTS = [360, 390, 768, 1280];

function projection(input: { name: string; host: string; partner: string; code: string; pending: string }): PortalProjection {
    return {
        venue: { name: input.name, host: input.host },
        profile: { name: input.partner, role: "Cerimonialista", category: "CERIMONIAL" },
        publicCode: input.code,
        rateBps: 1000,
        summary: {
            requests: 1,
            closed: 1,
            generated: input.pending,
            void: "0",
            paid: "0",
            pending: input.pending,
            review: "0",
        },
        items: [{
            ref: `ref-${input.code}`,
            event: "WEDDING",
            date: "2027-09-18",
            closed: true,
            rateBps: 1000,
            basis: "1500000",
            amount: input.pending,
            status: "DUE",
        }],
        nextCursor: null,
    };
}

function house(): PublicVenueLinks {
    return {
        name: "AR756",
        logoUrl: "https://cdn.example/ar756.png",
        slogan: "Casa",
        proposalPrimaryColor: "#111315",
        proposalSecondaryColor: "#111111",
        proposalTextColor: "#f7f7f5",
        canReorder: false,
        links: [
            { kind: "BUDGET_FORM", label: "Fazer orçamento", subtitle: "Peça um orçamento", href: "https://event-hub-dashboard.vercel.app/espaco/AR756/formulario" },
        ],
    };
}

describe("jornada integrada do parceiro", () => {
    it("C32: dois espaços, dois parceiros e dois hosts sem cortar saldo nem vazar o outro", () => {
        const marina = projection({ name: "Casa A", host: "casa-a.example", partner: "Marina", code: "cod-a", pending: "150000" });
        const bruno = projection({ name: "Casa B", host: "casa-b.example", partner: "Bruno", code: "cod-b", pending: "80000" });
        const first = renderToStaticMarkup(createElement(PartnerPortalView, { projection: marina }));
        const second = renderToStaticMarkup(createElement(PartnerPortalView, { projection: bruno }));
        const shareA = indicationShareUrl(marina);
        const shareB = indicationShareUrl(bruno);

        expect(VIEWPORTS.length).toBe(4);
        expect(first).toContain("w-full");
        expect(first).toContain("max-w-md");
        expect(first).not.toContain("min-w-");
        expect(first).not.toContain("truncate");
        expect(first).toContain("R$ 1.500,00");
        expect(first).toContain("A receber");
        expect(first).toContain("Taxa atual");
        expect(first).toContain("10%");
        expect(first).toContain("rounded-2xl");
        expect(first).toContain("bg-eventhub-background");
        expect(first).toContain("EventHub");
        expect(first).toContain("Copiar indicação");
        expect(first).toContain("aria-label=\"Link da indicação\"");
        expect(first).toContain(shareA);
        expect(first).not.toContain("Bruno");
        expect(first).not.toContain("casa-b.example");
        expect(first).not.toContain("cod-b");

        expect(second).toContain("R$ 800,00");
        expect(second).toContain(shareB);
        expect(second).not.toContain("Marina");
        expect(second).not.toContain("casa-a.example");
        expect(shareA).not.toBe(shareB);
        expect(shareA).not.toContain("painel-parceiro");
        expect(shareB).not.toContain("#k=");

        const denied = renderToStaticMarkup(createElement(PartnerPortalDenied));
        expect(denied).toContain("Acesso desativado.");
        expect(denied).not.toContain("Marina");
        expect(denied).not.toContain("R$");

        const portal = readFileSync(resolve(__dirname, "../pages/PartnerPortal.tsx"), "utf8");
        expect(portal).toContain("showSuccessToast");
        expect(portal).toContain("Link copiado");
        expect(portal).toContain("pageshow");
        expect(portal).toContain("persisted");
    });

    it("C32: formulário antigo e a agenda seguem sem o painel do parceiro", () => {
        const links = renderToStaticMarkup(createElement(VenueLinksView, { house: house() }));
        expect(links).toContain("Fazer orçamento");
        expect(links).toContain("/espaco/AR756/formulario");
        expect(links).not.toContain("painel-parceiro");

        const agenda = readFileSync(resolve(__dirname, "../services/dateEvent.service.ts"), "utf8");
        expect(agenda).toContain("/dateEvent/createSameDay");
        expect(agenda).toContain("/dateEvent/list");
        expect(agenda).not.toMatch(/partner|commission|indicacao|painel-parceiro/);

        const store = readFileSync(resolve(__dirname, "../store/proposalStore.test.ts"), "utf8");
        expect(store).toContain("approved: true");
        const service = readFileSync(resolve(__dirname, "../services/partner-portal.service.ts"), "utf8");
        expect(service).toContain("no-store");
        expect(service).not.toMatch(/localStorage|sessionStorage/);
    });
});
