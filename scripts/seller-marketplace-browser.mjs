import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer, preview } from "vite";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.SELLER_PLAYWRIGHT_MODULE || "playwright");
const port = Number(process.env.SELLER_MARKET_BROWSER_PORT || 8315);
const origin = `http://127.0.0.1:${port}`;
process.env.VITE_API_URL = "/market-fixture-api";
process.env.VITE_GOOGLE_CLIENT_ID = "fixture.apps.googleusercontent.com";
const outDir = process.env.SELLER_BROWSER_DIST;
const localOptions = { host: "127.0.0.1", port, strictPort: true };
const server = outDir ? await preview({ build: { outDir }, preview: localOptions }) : await createServer({ server: localOptions });
if ("listen" in server) await server.listen();

const capabilities = { account: true, discovery: true };
const account = { id: "seller-fixture", displayName: "Vendedora Fixture" };
const expiresAt = new Date(Date.now() + 300_000).toISOString();
const a = { venueId: "casa-a", name: "Casa Aurora" };
const b = { venueId: "casa-b", name: "Casa Brisa" };
const googleScript = `window.google = { accounts: { id: {
  initialize({ callback }) { window.fixtureGoogleCredential = callback; },
  renderButton(container) {
    const button = document.createElement("button");
    button.textContent = "Entrar com Google";
    button.onclick = () => window.fixtureGoogleCredential({ credential: "market-fixture" });
    container.replaceChildren(button);
  }
}}};`;
const publication = { venueId: a.venueId, acceptingApplications: true, version: 1, eventTypes: "Casamento" };

function reportFor(space, params) {
  const indicated = space === a ? 14 : 21;
  const tab = params.get("tab");
  if (!tab) return { requests: indicated, closed: 1, generated: "10000", pending: "0", paid: "0" };
  const year = params.get("year");
  const month = params.get("month");
  const activeSince = `${year}-08-18`;
  const period = {
    year, month: month ? Number(month) : null,
    start: month === "08" || !month ? activeSince : `${year}-${month}-01`,
    end: `${Number(year) + 1}-01-01`,
  };
  const data = {
    orcamentos: { indicated, approved: 1, conversionRate: 1 / indicated, categories: [], series: [] },
    eventos: { confirmed: 1, guestCount: 50, categories: [], upcoming: [], series: [] },
    comissoes: {
      generatedCents: "10000", netReceivedCents: "-2500", currentPendingCents: "4000",
      balanceAsOf: `${year}-12-20`, statement: { items: [], nextCursor: null }, series: [],
    },
  };
  return { venueName: space.name, activeSince, period, status: "ok", tab, data: data[tab] };
}

let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.SELLER_BROWSER_EXECUTABLE });
  for (const width of [360, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    let spaces = [];
    let application;
    const errors = [];
    await context.route("https://**/*", (route) => {
      if (route.request().url().startsWith("https://accounts.google.com/gsi/client")) {
        return route.fulfill({ contentType: "text/javascript", body: googleScript });
      }
      return route.abort();
    });
    await context.route(`${origin}/market-fixture-api/**`, (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname.replace("/market-fixture-api", "");
      const respond = (json, status = 200) => route.fulfill({ json, status });
      if (path === "/seller-account/google") {
        assert.equal(request.postDataJSON().credential, "market-fixture");
        return respond({ session: "account-fixture", expiresAt, account, capabilities }, 201);
      }
      if (path === "/seller-account/me") return respond({ account, capabilities });
      if (path === "/seller-account/logout") return route.fulfill({ status: 204 });
      if (path === "/seller-account/spaces") return respond({ items: spaces, nextCursor: null });
      if (path === "/seller-account/discovery") return respond({ items: [{ id: a.venueId, name: a.name, city: "Curitiba", state: "PR" }], nextCursor: null });
      if (path === "/seller-account/discovery/casa-a") return respond({
        id: a.venueId, name: a.name, city: "Curitiba", rentalRange: "R$ 3 a 5 mil",
        metrics: { state: "AVAILABLE", asOf: expiresAt, requests: 24, closed: 6, conversion: { numerator: 6, denominator: 24 } },
      });
      if (path === "/seller-account/applications" && request.method() === "POST") {
        assert.deepEqual(request.postDataJSON(), { venueId: a.venueId, rateBps: 850 });
        assert.ok(request.headers()["idempotency-key"]);
        application = { applicationId: "application-a", venueId: a.venueId, venueName: a.name, sellerName: account.displayName,
          initiatorKind: "SELLER", awaitingActorKind: "SELLER", status: "COUNTERED", version: 2, offerRevision: 2,
          offers: [{ revision: 1, rateBps: 850, actorKind: "SELLER" }, { revision: 2, rateBps: 900, actorKind: "VENUE" }],
          actions: ["accept", "decline", "withdraw"] };
        return respond(application, 201);
      }
      if (path === "/seller-account/applications/application-a/accept") {
        assert.deepEqual(request.postDataJSON(), { expectedVersion: 2, offerRevision: 2 });
        application = { ...application, status: "ACCEPTED", version: 3, awaitingActorKind: null, actions: [] };
        spaces = [a, b];
        return respond(application);
      }
      if (path === "/seller-account/applications/application-a") return respond(application);
      if (path === "/seller-account/application-notices") return respond({ items: [], nextCursor: null, unreadCount: 0 });
      if (path === "/seller-auth/reports" && request.headers()["x-seller-session"] === "legacy-fixture") {
        return respond(reportFor(a, url.searchParams));
      }
      const match = /^\/seller-account\/spaces\/([^/]+)\/(link|reports|overview|notices)$/.exec(path);
      if (match) {
        const space = spaces.find(({ venueId }) => venueId === match[1]);
        if (!space) return respond({ code: "NOT_FOUND", message: "Registro indisponível." }, 404);
        if (match[2] === "reports") return respond(reportFor(space, url.searchParams));
        if (match[2] === "notices") return respond({ items: [], summary: { total: 0, unread: 0, read: 0 }, page: 1, totalPages: 1 });
        return respond({ venue: { name: space.name, host: "" }, publicCode: `codigo-${space.venueId}`,
          profile: { name: account.displayName, role: null, category: null }, rateBps: 900, items: [],
          summary: { requests: 0, closed: 0, generated: "0", pending: "0", paid: "0", void: "0", review: "0" }, nextCursor: null });
      }
      if (path === "/user/getById") return respond({ data: { id: "operator", name: "Gestor", email: "operator@example.test" } });
      if (path === "/venue/getById") return respond({ data: { id: a.venueId, name: a.name, organizationId: "org-fixture" } });
      if (path === "/organization/getById") return respond({ data: { id: "org-fixture", name: "Grupo Fixture" } });
      if (path === "/userOrganization/byOrganizationlist") return respond({ data: { userOrganizationByOrganizationList: [] } });
      if (path === "/userVenuePermission/get") return respond({ data: { venueId: a.venueId, permissions: "VIEW_VENUE_SELLERS,MANAGE_VENUE_SELLERS" } });
      if (path === `/venues/${a.venueId}/seller-recruitment`) return respond(publication);
      if (path === `/venues/${a.venueId}/seller-discovery`) return respond({ items: [{ id: account.id, displayName: account.displayName, city: "Curitiba" }], nextCursor: null });
      if (path === `/venues/${a.venueId}/seller-discovery/${account.id}`) return respond({
        id: account.id, displayName: account.displayName, city: "Curitiba", metrics: { state: "INSUFFICIENT_SAMPLE", asOf: expiresAt },
      });
      if (path === `/venues/${a.venueId}/seller-applications` && request.method() === "POST") {
        assert.deepEqual(request.postDataJSON(), { sellerAccountId: account.id, rateBps: 725 });
        application = { applicationId: "application-from-venue", venueId: a.venueId, venueName: a.name, sellerName: account.displayName,
          initiatorKind: "VENUE", awaitingActorKind: "SELLER", status: "PENDING_RESPONSE", version: 1, offerRevision: 1,
          offers: [{ revision: 1, rateBps: 725, actorKind: "VENUE" }], actions: ["withdraw"] };
        return respond(application, 201);
      }
      if (path === `/venues/${a.venueId}/seller-applications/application-from-venue`) return respond(application);
      if (path === `/venues/${a.venueId}/seller-application-notices`) return respond({ items: [], unreadCount: 0, nextCursor: null });
      return respond({ data: [], items: [] });
    });

    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(120000);
    page.on("pageerror", (error) => errors.push(error.message));
    async function navigateSeller(label) {
      if (width < 1024) await page.getByRole("button", { name: "Abrir menu" }).click();
      await page.getByRole("navigation").getByRole("link", { name: label, exact: true }).click();
    }
    await page.goto(`${origin}/vendedor`, { waitUntil: "domcontentloaded" });
    await page.waitForURL("**/vendedor/entrar*");
    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await page.getByText("Você ainda não tem espaços").waitFor();
    await page.getByRole("link", { name: "Procurar espaços", exact: true }).last().click();
    await page.getByRole("link", { name: "Ver perfil de Casa Aurora" }).click();
    await page.getByText("25%").waitFor();
    await page.getByText("6 de 24 pedidos").waitFor();
    await page.getByLabel("Comissão (%)", { exact: true }).fill("8,50");
    await page.getByRole("button", { name: "Enviar proposta" }).click();
    await page.getByRole("button", { name: "Aceitar proposta", exact: true }).click();
    await page.getByRole("button", { name: "Confirmar: aceitar proposta" }).click();
    await page.getByRole("link", { name: "Abrir espaço" }).click();
    await page.getByRole("heading", { name: "Visão geral" }).waitFor();
    await navigateSeller("Link de indicação");
    assert.match(await page.getByLabel("Link da indicação").inputValue(), /codigo-casa-a/);
    await navigateSeller("Voltar para Espaços");
    await page.getByRole("link", { name: "Abrir espaço Casa Brisa" }).click();
    await navigateSeller("Relatórios");
    await page.getByText("21", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Ago", exact: true }).click();
    await page.getByRole("tab", { name: "EVENTOS", exact: true }).click();
    await page.getByText("Convidados previstos").waitFor();
    assert.equal(await page.getByRole("button", { name: "Ago", exact: true }).getAttribute("aria-pressed"), "true");
    assert.equal(await page.getByRole("button", { name: "Jul", exact: true }).isDisabled(), true);
    await page.getByRole("tab", { name: "COMISSÕES", exact: true }).click();
    await page.getByText("Saldo atual a receber").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByText("21", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    await page.getByRole("button", { name: "Sair" }).click();
    await page.waitForURL("**/vendedor/entrar");
    await page.evaluate(({ expiresAt, venueId, venueName }) => {
      localStorage.setItem("@EventHub:sellerSession", JSON.stringify({ session: "legacy-fixture", expiresAt, venueId, venueName }));
    }, { expiresAt, venueId: a.venueId, venueName: a.name });
    await page.goto(`${origin}/vendedor/${a.venueId}/relatorios`, { waitUntil: "domcontentloaded" });
    await page.getByText("14", { exact: true }).waitFor();
    await page.getByRole("tab", { name: "COMISSÕES", exact: true }).click();
    await page.getByText("Saldo atual a receber").waitFor();
    await page.evaluate(() => localStorage.removeItem("@EventHub:sellerSession"));
    if (width === 1280) {
      await page.evaluate(() => {
        localStorage.setItem("@EventHub:token", "operator-token-fixture");
        localStorage.setItem("@EventHub:session", JSON.stringify({ userId: "operator", id: "operator-session", expiresAt: "2099-01-01T00:00:00.000Z" }));
      });
      await page.goto(`${origin}/venue/${a.venueId}/sellers/procurar`, { waitUntil: "domcontentloaded" });
      await page.getByRole("link", { name: "Ver perfil de Vendedora Fixture" }).click();
      await page.getByText("Ainda sem dados suficientes").waitFor();
      await page.getByLabel("Comissão (%)", { exact: true }).fill("7,25");
      await page.getByRole("button", { name: "Enviar proposta" }).click();
      await page.waitForURL("**/solicitacoes/application-from-venue");
      await page.getByText("Comissão vigente de 7,25%").waitFor();
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`Marketplace no browser (${width}px): sessão, descoberta, proposta, aceite, navegação e isolamento.`);
  }
} finally {
  await browser?.close();
  if ("close" in server) await server.close();
  else await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
