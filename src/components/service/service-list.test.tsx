import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { listFilterKey, useListFilterStore } from "@/store/listFilterStore";
import type { Service } from "@/types/service";
import { ServiceList } from "./service-list";

function service(name: string, contractedCount?: number): Service {
  return {
    id: name,
    name,
    price: 300,
    venueId: "venue",
    createdAt: new Date(0),
    updatedAt: new Date(0),
    rpaRequired: false,
    pricingType: name === "Painel de LED" ? "PER_HOUR" : "FIXED",
    ...(contractedCount === undefined ? {} : { contractedCount }),
  };
}

const route = "/venue/venue-a/services";

function renderList(services: Service[]) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[route]}>
      <ServiceList
        services={services}
        status="ready"
        canEdit
        onRetry={() => undefined}
        onCreateClick={() => undefined}
        onEditClick={() => undefined}
      />
    </MemoryRouter>,
  );
}

describe("lista de serviços", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
  });

  it("mostra a busca e os nomes contratados, sem os três filtros", () => {
    const html = renderList([
      service("Limpeza", 1),
      service("Painel de LED", 0),
    ]);
    expect(html).toContain("Buscar serviço...");
    expect(html).not.toContain("Tipo de cobrança");
    expect(html).not.toContain("Foto · Todas");
    expect(html).not.toContain("Nome · A a Z");
    expect(html).toContain("Mais contratado");
    expect(html).toContain("Menos contratado");
    expect(html).toContain("1 contrato");
    expect(html).toContain("0 contratos");
    expect(html).not.toContain("Preço fixo</dt>");
    expect(html).not.toContain("Por hora</dt>");
  });

  it("mantém os cards quando a busca reduz a grade e ordena A–Z apesar do filtro antigo", () => {
    const key = listFilterKey(route, "servicos");
    useListFilterStore.getState().setSnapshot(key, { q: "led", order: "desc", pricing: "FIXED", photo: "without" });
    const html = renderList([
      service("Limpeza", 1),
      service("Painel de LED", 0),
    ]);
    expect(html).toContain("1 contrato");
    expect(html).toContain("0 contratos");
    expect(html).toContain("Painel de LED");
    expect(html).not.toContain("Limpeza</h2>");
  });

  it("mostra Nenhum, o mesmo nome nos dois cards e traço quando a contagem não veio", () => {
    expect(renderList([service("Limpeza", 0), service("Painel de LED", 0)])).toContain("Nenhum");
    const only = renderList([service("Limpeza", 3)]);
    expect(only.match(/Limpeza/g)?.length).toBeGreaterThanOrEqual(3);
    expect(only).toContain("3 contratos");
    const missing = renderList([service("Limpeza")]);
    expect(missing).toContain("—");
    expect(missing).not.toContain("0 contratos");
    const longName = "Serviço de recepção e apoio operacional da casa durante todo o evento";
    expect(renderList([service(longName, 2)])).toContain("line-clamp-2");
  });
});
