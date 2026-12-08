import { describe, expect, it } from "vitest";
import type { Service } from "@/types/service";
import { readListFilter } from "@/store/listFilterStore";
import { defaultCatalogFilters, filterCatalog, summarizeCatalog } from "./service-catalog";

function service(name: string, fields: Partial<Service> = {}): Service {
  return {
    id: name,
    name,
    price: 300,
    venueId: "venue",
    createdAt: new Date(0),
    updatedAt: new Date(0),
    rpaRequired: false,
    contractedCount: 0,
    ...fields,
  };
}

describe("catálogo de serviços", () => {
  const services = [
    service("Segurança"),
    service("Limpeza", { imageUrl: " ", contractedCount: 1 }),
    service("Painel de LED", { pricingType: "PER_HOUR", imageUrl: "/painel.jpg", contractedCount: 0 }),
    service("Recepcionista"),
  ];

  it("normaliza a busca e mantém a ordem A–Z", () => {
    expect(filterCatalog(services, { q: "  SEGURANCA  " })).toEqual([services[0]]);
    expect(filterCatalog(services, { q: "" }).map(({ name }) => name)).toEqual([
      "Limpeza",
      "Painel de LED",
      "Recepcionista",
      "Segurança",
    ]);
    expect(services.map(({ name }) => name)).toEqual(["Segurança", "Limpeza", "Painel de LED", "Recepcionista"]);
  });

  it("ignora cobrança, foto e ordem gravadas no filtro antigo", () => {
    expect(readListFilter({ lista: { q: "led", pricing: "PER_HOUR", photo: "with", order: "desc" } }, "lista", defaultCatalogFilters))
      .toEqual({ q: "led" });
    expect(filterCatalog(services, { q: "led" }).map(({ name }) => name)).toEqual(["Painel de LED"]);
  });

  it("escolhe o mais e o menos contratado no catálogo recebido", () => {
    const summary = summarizeCatalog(services);
    expect(summary.total).toBe(4);
    expect(summary.most).toEqual({ state: "name", name: "Limpeza", count: 1 });
    expect(summary.least).toEqual({ state: "name", name: "Painel de LED", count: 0 });
  });

  it("desempata pelo nome e deixa o zero perder de qualquer positivo", () => {
    const tied = [
      service("Buffet", { contractedCount: 4 }),
      service("Áudio", { contractedCount: 4 }),
      service("Limpeza", { contractedCount: 0 }),
    ];
    expect(summarizeCatalog(tied).most).toEqual({ state: "name", name: "Áudio", count: 4 });
    expect(summarizeCatalog(tied).least).toEqual({ state: "name", name: "Limpeza", count: 0 });
  });

  it("mostra Nenhum quando ninguém foi contratado ou o catálogo está vazio", () => {
    expect(summarizeCatalog(services.map((item) => ({ ...item, contractedCount: 0 }))).most).toEqual({ state: "none" });
    expect(summarizeCatalog([]).least).toEqual({ state: "none" });
  });

  it("repete o único serviço contratado e marca contagem ausente", () => {
    const only = service("Limpeza", { contractedCount: 3 });
    expect(summarizeCatalog([only])).toEqual({
      total: 1,
      most: { state: "name", name: "Limpeza", count: 3 },
      least: { state: "name", name: "Limpeza", count: 3 },
    });
    const { contractedCount: _count, ...withoutCount } = services[0];
    expect(summarizeCatalog([withoutCount, services[1]]).most).toEqual({ state: "unavailable" });
  });
});
