import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { preview } from "vite";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.SELLER_PLAYWRIGHT_MODULE || "playwright");
const port = 33151;
const origin = `http://127.0.0.1:${port}`;
const basePath = "/espaco/Casa%20Fixture";
const server = await preview({
  build: { outDir: process.env.SELLER_BROWSER_DIST || "dist" },
  preview: { host: "127.0.0.1", port, strictPort: true },
});

const projection = {
  venue: { name: "Casa Fixture", host: "" },
  profile: { name: "Marina Vendedora", role: null, category: null },
  publicCode: "marina-publico", rateBps: 1000,
  summary: { requests: 1, closed: 1, generated: "130500", void: "0", paid: "0", pending: "130500", review: "0" },
  items: [{ ref: "evento-1", event: "Casamento", date: "2027-09-12", closed: true, rateBps: 1000, basis: "1305000", amount: "130500", status: "DUE" }],
  nextCursor: null,
};

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.SELLER_BROWSER_EXECUTABLE, headless: true });
  for (const width of [360, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const errors = [];
    const apiPaths = [];
    let exchanged = 0;
    let revoked = false;
    const sellers = [];
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin && !url.pathname.startsWith("/fixtures-api/")) return route.continue();
      const path = url.pathname.replace(/^\/fixtures-api/, "");
      apiPaths.push(path);
      if (path === "/seller-portal/session" && request.method() === "POST") {
        const input = request.postDataJSON();
        if (input.secret !== "fixture-secret") return route.fulfill({ status: 401 });
        exchanged++;
        return route.fulfill({ status: 201, json: { session: "fixture-session", expiresAt: new Date(Date.now() + 300000).toISOString() } });
      }
      if (path === "/seller-portal/me") {
        if (request.headers()["x-partner-session"] !== "fixture-session" || revoked) return route.fulfill({ status: 401 });
        return route.fulfill({ json: projection });
      }
      if (path === "/user/getById") return route.fulfill({ json: { data: { id: "operator", name: "Operador Fixture", username: "operador", email: "operator@example.test" } } });
      if (path === "/auth/authenticate") return route.fulfill({ json: {
        accessToken: "token-sintetico-sem-rede",
        session: { id: "session-fixture", userId: "operator", expiresAt: new Date(Date.now() + 300000).toISOString() },
      } });
      if (path === "/venue/getById") return route.fulfill({ json: { data: { id: "venue-a", name: "Casa Fixture", organizationId: "org-a" } } });
      if (path === "/organization/getById") return route.fulfill({ json: { data: { id: "org-a", name: "Organização Fixture" } } });
      if (path === "/userVenuePermission/get") return route.fulfill({ json: { data: { venueId: "venue-a", permissions: "VIEW_VENUE_SELLERS,MANAGE_VENUE_SELLERS" } } });
      if (path === "/userOrganization/byOrganizationlist") return route.fulfill({ json: { data: { userOrganizationByOrganizationList: [] } } });
      if (path === "/venue/links/venue-a") return route.fulfill({ json: { data: { links: [], usedKinds: [] } } });
      if (path === "/venues/venue-a/sellers") {
        if (request.method() === "POST") {
          const input = request.postDataJSON();
          const item = { ...input, sellerId: `seller-${sellers.length + 1}`, publicCode: "fixture-codigo", version: 1,
            partnerName: input.partnerContactId ? "Parceiro Fixture" : null };
          sellers.push(item);
          return route.fulfill({ status: 201, json: item });
        }
        return route.fulfill({ json: { items: sellers, page: 1, pageSize: 30, total: sellers.length } });
      }
      if (path === "/venues/venue-a/sellers/partner-options") {
        return route.fulfill({ json: { items: [{ id: "partner-a", name: "Parceiro Fixture" }] } });
      }
      const sellerPath = /^\/venues\/venue-a\/sellers\/(seller-\d+)(\/access)?$/.exec(path);
      if (sellerPath) {
        const item = sellers.find(({ sellerId }) => sellerId === sellerPath[1]);
        if (!item) return route.fulfill({ status: 404 });
        return route.fulfill({ json: sellerPath[2] ? { hasAccess: false, version: item.version } : item });
      }
      if (url.origin === origin) return route.fulfill({ json: { success: true, data: [], items: [] } });
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${origin}${basePath}/painel-vendedor#k=fixture-secret`, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.getByText("Marina Vendedora", { exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, "");
    assert.equal(exchanged, 1);
    assert.match(await page.getByRole("textbox", { name: "Link da indicação" }).inputValue(), /\/espaco\/Casa%20Fixture\/formulario\?indicacao=marina-publico$/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    assert.equal(await page.getByText("R$ 1.305,00", { exact: true }).count() > 0, true);
    revoked = true;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.getByText("Acesso indisponível. Peça um novo link ao espaço.").waitFor();
    assert.equal(await page.getByText("Marina Vendedora", { exact: true }).count(), 0);
    assert.deepEqual(errors, []);
    console.log(`Portal e revogação validados em ${width}px.`);
    await page.goto(`${origin}/venue/venue-a/sellers`, { waitUntil: "domcontentloaded" });
    await page.getByPlaceholder("seu@email.com").fill("operator@example.test");
    await page.getByPlaceholder("••••••••").fill("fixture-password");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    try {
      await page.getByRole("button", { name: "Novo vendedor", exact: true }).click();
    } catch (error) {
      const body = await page.locator("body").innerText();
      throw new Error(`Gestão não abriu em ${page.url()}. APIs simuladas: ${apiPaths.join(", ")}. Tela: ${body.slice(0, 500)}. Erros: ${errors.join(", ")}`, { cause: error });
    }
    await page.getByLabel("Nome do vendedor", { exact: true }).fill("Vendedor Independente Fixture");
    await page.getByRole("button", { name: "Salvar vendedor", exact: true }).click();
    await page.getByRole("heading", { name: "Vendedor Independente Fixture" }).waitFor();
    assert.equal(sellers[0].partnerContactId, null);
    console.log(`Cadastro independente validado em ${width}px.`);
    await page.getByRole("link", { name: "Voltar para Vendedores" }).click();
    await page.getByRole("button", { name: "Novo vendedor", exact: true }).click();
    await page.getByLabel("Vínculo", { exact: true }).selectOption("partner");
    await page.getByLabel("Parceiro", { exact: true }).selectOption("partner-a");
    await page.getByRole("button", { name: "Salvar vendedor", exact: true }).click();
    await page.getByRole("heading", { name: "Parceiro Fixture" }).waitFor();
    assert.equal(sellers[1].partnerContactId, "partner-a");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`Portal e gestão validados em ${width}px, com sessão, revogação e cadastro independente e vinculado simulados.`);
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
