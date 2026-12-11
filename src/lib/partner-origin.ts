export type PartnerOrigin = { name: string; sellerId?: string; contactId?: string | null };

export type PartnerOriginState = {
  sellerId?: string;
  partnerContactId: string;
  partnerName: string;
  page: number;
};

export function applyPartnerOrigin<T extends PartnerOriginState>(state: T, origin: PartnerOrigin): T {
  if (origin.sellerId) {
    return { ...state, sellerId: origin.sellerId, partnerContactId: "", partnerName: origin.name, page: 1 };
  }
  if (!origin.contactId) return state;
  if (state.partnerContactId === origin.contactId && state.partnerName === origin.name && state.page === 1) {
    return state;
  }
  return { ...state, ...(state.sellerId ? { sellerId: undefined } : {}), partnerContactId: origin.contactId, partnerName: origin.name, page: 1 };
}

export function clearPartnerOrigin<T extends PartnerOriginState>(state: T): T {
  if (!state.sellerId && !state.partnerContactId && !state.partnerName && state.page === 1) return state;
  return { ...state, ...(state.sellerId ? { sellerId: undefined } : {}), partnerContactId: "", partnerName: "", page: 1 };
}

export function partnerRateLabel(rateBps: number | undefined): string | null {
  if (rateBps === undefined) return null;
  const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(rateBps / 100);
  return `Taxa ${percent}%`;
}

export function partnerContactQuery(canSeeOrigin: boolean, partnerContactId: string): string | undefined {
  const id = partnerContactId.trim();
  if (!canSeeOrigin || !id) return undefined;
  return id;
}
