import type { Service, ServicePricingType } from "@/types/service";

export const pricingLabels: Record<ServicePricingType, string> = {
  FIXED: "Preço fixo",
  PER_HOUR: "Por hora",
  PER_PERSON: "Por pessoa",
};

type CatalogFilters = {
  q: string;
};

export const defaultCatalogFilters: CatalogFilters = {
  q: "",
};

export type ContractedHighlight =
  | { state: "name"; name: string; count: number }
  | { state: "none" }
  | { state: "unavailable" };

export function catalogPricingType(service: Service): ServicePricingType {
  return service.pricingType ?? "FIXED";
}

export function catalogPhoto(service: Service) {
  return service.imageUrl?.trim() || undefined;
}

function searchKey(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

const nameOrder = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

export function filterCatalog(services: Service[], filters: CatalogFilters) {
  const query = searchKey(filters.q.trim());
  return services
    .filter((service) => searchKey(service.name).includes(query))
    .sort((left, right) => nameOrder.compare(left.name, right.name));
}

export function contractCountLabel(count: number) {
  return count === 1 ? "1 contrato" : `${count} contratos`;
}

function pickContracted(services: Service[], direction: "most" | "least"): Service {
  return services.reduce((winner, service) => {
    const count = service.contractedCount ?? 0;
    const winnerCount = winner.contractedCount ?? 0;
    const preferred = direction === "most" ? count > winnerCount : count < winnerCount;
    if (preferred) return service;
    if (count === winnerCount && nameOrder.compare(service.name, winner.name) < 0) return service;
    return winner;
  });
}

function named(service: Service): ContractedHighlight {
  return { state: "name", name: service.name, count: service.contractedCount ?? 0 };
}

export function summarizeCatalog(services: Service[]) {
  if (services.length === 0) {
    return { total: 0, most: { state: "none" } as ContractedHighlight, least: { state: "none" } as ContractedHighlight };
  }
  if (services.some((service) => typeof service.contractedCount !== "number")) {
    return {
      total: services.length,
      most: { state: "unavailable" } as ContractedHighlight,
      least: { state: "unavailable" } as ContractedHighlight,
    };
  }
  const most = pickContracted(services, "most");
  const least = pickContracted(services, "least");
  if ((most.contractedCount ?? 0) === 0) {
    return { total: services.length, most: { state: "none" } as ContractedHighlight, least: { state: "none" } as ContractedHighlight };
  }
  return { total: services.length, most: named(most), least: named(least) };
}
