export type IncentiveReach = "all" | "house" | "one";

export type IncentiveListOffer = {
  name: string;
  partnershipId: string | null;
  rentalCategoryId: string;
};

export type IncentiveListFilter = {
  searchTerm: string;
  reach: IncentiveReach;
  categoryId: string;
};

const emptyCards = { total: "—", house: "—", one: "—" };

export function incentiveSummary(offers: Pick<IncentiveListOffer, "partnershipId">[]) {
  const house = offers.filter((offer) => offer.partnershipId == null).length;
  return { total: offers.length, house, one: offers.length - house };
}

export function incentiveSummaryCards(summary: ReturnType<typeof incentiveSummary> | null | undefined) {
  if (!summary) return emptyCards;
  return {
    total: String(summary.total),
    house: String(summary.house),
    one: String(summary.one),
  };
}

export function visibleIncentives<T extends IncentiveListOffer>(offers: T[], filter: IncentiveListFilter) {
  const term = filter.searchTerm.trim().toLocaleLowerCase("pt-BR");
  return offers.filter((offer) => {
    if (term && !offer.name.toLocaleLowerCase("pt-BR").includes(term)) return false;
    if (filter.reach === "house" && offer.partnershipId != null) return false;
    if (filter.reach === "one" && offer.partnershipId == null) return false;
    if (filter.categoryId && offer.rentalCategoryId !== filter.categoryId) return false;
    return true;
  });
}

export function incentiveCountLabel(count: number) {
  return `${count} ${count === 1 ? "oferta" : "ofertas"}`;
}

export function incentiveEmptyCopy(categoryCount: number) {
  return categoryCount
    ? "Nenhum incentivo publicado."
    : "Cadastre uma categoria em Metas e Preços para publicar uma oferta.";
}
