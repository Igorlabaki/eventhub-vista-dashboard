import { readFileSync } from "fs";
import { resolve } from "path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PUBLIC_ROUTES as axiosPublicRoutes } from "@/lib/axios";
import { PUBLIC_ROUTES as bootstrapPublicRoutes } from "@/hooks/useBootstrapUser";
import {
    capturePortalSecretBeforeAnalytics,
    consumePortalSecret,
    resetPortalFragmentForTests,
    takePortalFragment,
} from "@/lib/partner-portal-fragment";
import { indicationShareUrl, PartnerPortalDenied, PartnerPortalView } from "@/pages/PartnerPortal";
import { copyIndication, openFixedPartnerPortal, openPartnerSession, readPartnerPortal, type PortalProjection } from "@/services/partner-portal.service";

const SECRET = "segredo-do-fragmento";

const projection: PortalProjection = {
    venue: { name: "Casa", host: "casa.example" },
    profile: { name: "Marina", role: "Cerimonialista", category: "CERIMONIAL" },
    publicCode: "codigo-publico",
    rateBps: 1000,
    summary: {
        requests: 2,
        closed: 1,
        generated: "150000",
        void: "0",
        paid: "0",
        pending: "150000",
        review: "0",
    },
    items: [{
        ref: "opaco",
        event: "WEDDING",
        date: "2027-09-18",
        closed: true,
        rateBps: 500,
        basis: "1500000",
        amount: "150000",
        status: "DUE",
    }],
    nextCursor: null,
};

function location(hash: string) {
    return {
        pathname: "/espaco/Casa/painel-parceiro",
        search: "",
        hash,
        replaceState: [] as string[],
    };
}

describe("painel privado do parceiro", () => {
    it("C26: limpa o fragmento, compartilha só a indicação e não restaura o segredo", async () => {
        resetPortalFragmentForTests();
        const current = location(`#k=${SECRET}`);
        const history = {
            replaceState: (_data: null, _unused: string, url?: string | null) => {
                current.replaceState.push(url ?? "");
                current.hash = "";
            },
        };
        capturePortalSecretBeforeAnalytics(current, history);
        expect(current.hash).toBe("");
        expect(current.replaceState[0]).toBe("/espaco/Casa/painel-parceiro");
        expect(current.replaceState.join("")).not.toContain(SECRET);
        expect(consumePortalSecret()).toBe(SECRET);
        expect(consumePortalSecret()).toBeNull();

        const share = indicationShareUrl(projection);
        expect(share).toContain("/formulario");
        expect(share).toContain("indicacao=codigo-publico");
        expect(share).not.toContain(SECRET);
        expect(share).not.toContain("painel-parceiro");
        expect(share.startsWith("https://casa.example")).toBe(true);

        const html = renderToStaticMarkup(<PartnerPortalView projection={projection} />);
        expect(html).toContain("Taxa atual");
        expect(html).toContain("10%");
        expect(html).toContain("rounded-2xl");
        expect(html).toContain("Taxa histórica 5%");
        expect(html).toContain("WEDDING");
        expect(html).toContain("w-full");
        expect(html).not.toContain("min-w-");
        expect(html).toContain(share);
        expect(html).not.toContain(SECRET);
        expect(html).not.toContain("#k=");

        const denied = renderToStaticMarkup(<PartnerPortalDenied />);
        expect(denied).toContain("Acesso desativado.");
        expect(denied).not.toContain("Marina");
        expect(denied).not.toContain(SECRET);
        const active = renderToStaticMarkup(<PartnerPortalView projection={projection} />);
        expect(active).toContain("Taxa atual");
        expect(active).toContain("10%");
        const disabledRead = await openFixedPartnerPortal("Casa", "contato-1", (async () => new Response(JSON.stringify({
            code: "DISABLED",
            message: "Acesso desativado.",
        }), { status: 404 })) as typeof fetch);
        expect(disabledRead).toBe("disabled");

        const written: string[] = [];
        await expect(copyIndication(share, async (value) => {
            written.push(value);
        })).resolves.toBe(true);
        expect(written).toEqual([share]);
        await expect(copyIndication(`https://casa.example/painel-parceiro#k=${SECRET}`, async () => undefined)).resolves.toBe(false);

        const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
        const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
            calls.push({ url: String(url), init });
            if (String(url).endsWith("/partner-portal/session")) {
                return new Response(JSON.stringify({ session: "sessao-curta", expiresAt: "2026-12-09T12:15:00.000Z" }), { status: 201 });
            }
            return new Response(JSON.stringify(projection), { status: 200 });
        }) as typeof fetch;
        const opened = await openPartnerSession({ secret: SECRET, venueKey: "Casa", host: "casa.example" }, fetchImpl);
        const read = await readPartnerPortal(opened?.session ?? "", null, fetchImpl);
        expect(read?.profile.name).toBe("Marina");
        expect(JSON.stringify(calls)).not.toContain("Authorization");
        expect(calls.every((call) => call.init?.cache === "no-store")).toBe(true);
        const revoked = await readPartnerPortal("sessao-curta", null, (async () => new Response(null, { status: 401 })) as typeof fetch);
        expect(revoked).toBeNull();

        expect(axiosPublicRoutes).toContain("/espaco/:id/painel-parceiro");
        expect(bootstrapPublicRoutes).toContain("/espaco/:id/painel-parceiro");
        const main = readFileSync(resolve(__dirname, "../main.tsx"), "utf8");
        const service = readFileSync(resolve(__dirname, "../services/partner-portal.service.ts"), "utf8");
        expect(main.indexOf("partner-portal-fragment")).toBeLessThan(main.indexOf("createRoot"));
        expect(service).not.toMatch(/axios|localStorage|sessionStorage/);
        expect(takePortalFragment(location(""), { replaceState: () => undefined })).toBeNull();
    });

    it("mostra os totais em cards e o link de indicação no host da página aberta", () => {
        const empty: PortalProjection = {
            ...projection,
            venue: { name: "AR756", host: "" },
            summary: { ...projection.summary, requests: 0, closed: 0, generated: "0", pending: "0", paid: "0", review: "0" },
            items: [],
        };
        const html = renderToStaticMarkup(<PartnerPortalView projection={empty} />);
        expect(html).toContain("Orçamentos");
        expect(html).toContain("Fechados");
        expect(html).toContain("Gerado");
        expect(html).toContain("Pendente");
        expect(html).toContain("Recebido");
        expect(html).toContain("Revisão");
        expect(html).toContain("Nenhum orçamento ainda");
        expect(html).toContain("rounded-2xl");
        expect(html).toContain("bg-eventhub-background");
        expect(html).toContain("EventHub");
        expect(html).not.toMatch(/completeClientName|whatsapp|cpf|cnpj/);

        const local = indicationShareUrl(empty, "http://localhost:3000/espaco/AR756/painel-parceiro?parceiro=1");
        expect(local).toBe("http://localhost:3000/espaco/AR756/formulario?indicacao=codigo-publico");
        expect(local).not.toContain("vercel.app");

        const ownHost = indicationShareUrl(projection, "http://localhost:3000");
        expect(ownHost.startsWith("https://casa.example")).toBe(true);
    });
});
