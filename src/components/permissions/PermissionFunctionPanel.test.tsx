import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  PermissionFunctionPanel,
  functionListSummary,
  functionsMatchingName,
} from "./PermissionFunctionPanel";

const functions = [
  { id: "fn-1", name: "Segurança", permissions: ["VIEW_VENUE_CALENDAR", "VIEW_VENUE_EVENTS"] },
  { id: "fn-2", name: "Recepção", permissions: ["VIEW_VENUE_CALENDAR", "VIEW_VENUE_EVENTS", "EDIT_VENUE_CONFIG", "VIEW_VENUE_CONFIG"] },
];

function renderPanel(client: QueryClient, canCreate = true) {
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <PermissionFunctionPanel organizationId="org-1" canCreate={canCreate} onCreate={() => undefined} />
    </QueryClientProvider>,
  );
}

describe("aba Funções", () => {
  it("conta funções, o maior pacote e a média", () => {
    expect(functionListSummary(functions)).toEqual({ count: "2", max: "4", average: "3" });
    expect(functionListSummary([])).toEqual({ count: "0", max: "0", average: "0" });
    expect(functionListSummary([
      { permissions: ["a"] },
      { permissions: ["a", "b", "c", "d"] },
    ]).average).toBe("2,5");
  });

  it("a busca recorta pelo nome e ignora maiúsculas", () => {
    expect(functionsMatchingName(functions, "  segu ").map((item) => item.name)).toEqual(["Segurança"]);
    expect(functionsMatchingName(functions, "")).toHaveLength(2);
    expect(functionsMatchingName(functions, "financeiro")).toHaveLength(0);
  });

  it("mostra os cards e o botão Nova função dentro do filtro", () => {
    const client = new QueryClient();
    client.setQueryData(["permission-function", "org-1"], functions);
    const html = renderPanel(client);
    const filterAt = html.indexOf("rounded-3xl border bg-white p-4 shadow-sm");
    const buttonAt = html.indexOf("Nova função");
    const copyAt = html.indexOf("Atalho opcional");
    expect(html).toContain("Funções");
    expect(html).toContain("Acessos no maior pacote");
    expect(html).toContain("Média de acessos");
    expect(html).toContain(">2<");
    expect(html).toContain(">4<");
    expect(html).toContain(">3<");
    expect(html).toContain("Buscar por nome...");
    expect(filterAt).toBeGreaterThan(-1);
    expect(buttonAt).toBeGreaterThan(filterAt);
    expect(copyAt).toBeGreaterThan(buttonAt);
    expect(html).toContain("Segurança");
    expect(html).toContain("Recepção");
    expect(html).not.toContain("fixed bottom-6");
  });

  it("esconde Nova função de quem não pode criar", () => {
    const client = new QueryClient();
    client.setQueryData(["permission-function", "org-1"], functions);
    const html = renderPanel(client, false);
    expect(html).toContain("Buscar por nome...");
    expect(html).not.toContain("Nova função");
  });

  it("lista vazia mostra zero e o texto de nenhum atalho", () => {
    const client = new QueryClient();
    client.setQueryData(["permission-function", "org-1"], []);
    const html = renderPanel(client);
    expect(html).toContain("Acessos no maior pacote");
    expect(html).toContain(">0<");
    expect(html).toContain("Nenhum atalho. Você pode marcar os acessos de cada pessoa na hora.");
    expect(html).not.toContain("Nenhuma função encontrada para essa busca.");
  });
});
