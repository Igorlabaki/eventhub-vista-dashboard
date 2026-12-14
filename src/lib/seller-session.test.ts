import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sellerSections } from "@/components/sidebar/sidebar-nav-model";
import { sidebarLevel } from "@/components/sidebar/sidebar-level";
import {
  loginSellerGoogle,
  routeAfterSellerLogin,
  sellerGoogleBody,
  writeSellerSession,
} from "@/lib/seller-session";

const memory = {
  selectedVenueId: "v1",
  currentProposalId: null,
  currentOrganizationId: "o1",
};

describe("painel do vendedor", () => {
  it("mostra visão geral, relatórios e notificações na sidebar", () => {
    expect(sidebarLevel({ ...memory, pathname: "/vendedor/casa" })).toEqual({ kind: "seller", hold: false });
    expect(sellerSections.flatMap((section) => section.items).map((item) => item.title)).toEqual([
      "Visão geral",
      "Relatórios",
      "Notificações",
    ]);
  });

  it("envia só o credential e guarda a sessão fora do token de funcionário", async () => {
    expect(JSON.parse(sellerGoogleBody("token-google"))).toEqual({ credential: "token-google" });
    const bodies: string[] = [];
    const result = await loginSellerGoogle("token-google", async (_url, init) => {
      bodies.push(String(init?.body));
      return new Response(JSON.stringify({
        session: "sessao-1",
        expiresAt: "2026-12-22T15:00:00.000Z",
        venue: { venueId: "venue-1", venueName: "Casa" },
      }), { status: 201 });
    });
    expect(bodies).toEqual(['{"credential":"token-google"}']);
    expect(routeAfterSellerLogin(result === "denied" ? { venues: [], selection: "" } : result)).toBe("/vendedor/venue-1");
    const storage = { value: "", setItem: (_key: string, value: string) => { storage.value = value; }, getItem: () => storage.value, removeItem: () => undefined };
    if (result === "denied" || !("session" in result)) throw new Error("sessão ausente");
    writeSellerSession({
      session: result.session,
      expiresAt: result.expiresAt,
      venueId: result.venue.venueId,
      venueName: result.venue.venueName,
    }, storage);
    expect(storage.value).toContain("sessao-1");
    const axiosSource = readFileSync("src/lib/axios.ts", "utf8");
    const clientSource = readFileSync("src/lib/seller-session.ts", "utf8");
    expect(axiosSource).not.toContain("@EventHub:sellerSession");
    expect(clientSource).not.toContain("@EventHub:token");
    expect(clientSource).not.toContain("Authorization");
  });

  it("manda dois espaços para a escolha e o 401 de volta para a entrada", async () => {
    const choice = await loginSellerGoogle("token-google", async () => new Response(JSON.stringify({
      venues: [{ venueId: "a", venueName: "Casa" }, { venueId: "b", venueName: "Sítio" }],
      selection: "escolha",
    }), { status: 201 }));
    expect(choice).not.toBe("denied");
    if (choice === "denied") return;
    expect(routeAfterSellerLogin(choice)).toBe("/vendedor");
    const denied = await loginSellerGoogle("token-google", async () => new Response(JSON.stringify({ message: "Não foi possível entrar com esta conta." }), { status: 401 }));
    expect(denied).toBe("denied");
  });

  it("permite distinguir falha técnica de recusa de acesso", async () => {
    await expect(loginSellerGoogle("credencial", async () => new Response(null, { status: 503 })))
      .rejects.toThrow("Falha na autenticação do vendedor.");
    await expect(loginSellerGoogle("credencial", async () => Response.json({ session: "sem-espaço" })))
      .rejects.toThrow();
  });
});
