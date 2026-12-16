import { readFileSync } from "node:fs";
import { AxiosError } from "axios";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PUBLIC_ROUTES as bootstrapPublicRoutes } from "@/hooks/useBootstrapUser";
import { api, PUBLIC_ROUTES as axiosPublicRoutes } from "@/lib/axios";
import VenueRegistrationLanding from "./VenueRegistrationLanding";

const auth = vi.hoisted(() => ({ isAuthenticated: false }));

vi.mock("@/store/userStore", () => ({
  useUserStore: (select: (state: typeof auth) => unknown) => select(auth),
}));

const landingPath = "/espacos/cadastrar";

function renderLanding(isAuthenticated: boolean) {
  auth.isAuthenticated = isAuthenticated;
  return renderToStaticMarkup(
    <StaticRouter location={landingPath}>
      <VenueRegistrationLanding />
    </StaticRouter>,
  );
}

describe("landing de cadastro de espaços", () => {
  it("registra a página nas rotas públicas sem alterar as entradas de vendedor e orçamento", () => {
    expect(bootstrapPublicRoutes).toContain(landingPath);
    expect(axiosPublicRoutes).toContain(landingPath);

    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain(`path="${landingPath}" element={<VenueRegistrationLanding />}`);
    expect(app).toContain('path="/vendedor/entrar" element={<SellerLogin />}');
    expect(app).toContain('path="/espaco/:id/formulario" element={<ProposalForm />}');
  });

  it("oferece o cadastro, a entrada e as duas âncoras na página pública", () => {
    const html = renderLanding(false);

    expect(html.match(/href="\/register">Cadastrar meu espaço<\/a>/g)).toHaveLength(2);
    expect(html).toContain('href="/login">Entrar</a>');
    for (const section of ["recursos", "como-funciona"]) {
      expect(html).toContain(`href="#${section}"`);
      expect(html).toContain(`id="${section}" tabindex="-1"`);
    }
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain("Crie sua organização");
  });

  it("leva as duas ações de cadastro ao painel quando a sessão está autenticada", () => {
    const html = renderLanding(true);

    expect(html.match(/href="\/dashboard">Cadastrar meu espaço<\/a>/g)).toHaveLength(2);
    expect(html).not.toContain('href="/register"');
  });

  it("limpa a sessão e permanece na landing quando a renovação também retorna 401", async () => {
    const values = new Map([
      ["@EventHub:token", "expired-token"],
      ["@EventHub:session", '{"userId":"owner-test"}'],
    ]);
    const location = { pathname: landingPath, href: landingPath };
    const requests: Array<string | undefined> = [];
    const previousAdapter = api.defaults.adapter;

    vi.stubGlobal("window", { location });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      removeItem: (key: string) => values.delete(key),
    });
    api.defaults.adapter = async (config) => {
      requests.push(config.url);
      if (requests.length > 2) throw new Error("Renovação solicitada novamente");
      throw new AxiosError("Não autorizado", undefined, config, undefined, {
        status: 401, statusText: "Unauthorized", data: {}, headers: {}, config,
      });
    };

    try {
      await expect(api.get("/user/getById")).rejects.toMatchObject({ response: { status: 401 } });
      expect(requests).toEqual(["/user/getById", "/auth/refresh"]);
      expect(values.size).toBe(0);
      expect(location.href).toBe(landingPath);
    } finally {
      api.defaults.adapter = previousAdapter;
      vi.unstubAllGlobals();
    }
  });
});
