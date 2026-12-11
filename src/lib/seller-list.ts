import { publicVenueSellerShareUrl } from "@/lib/public-venue-presentation";

export type SellerListStatus = "all" | "active" | "inactive";

export interface SellerListCounts {
  total: number;
  active: number;
  inactive: number;
}

const emptyCards = { total: "—", active: "—", inactive: "—" };

export function sellerSummaryCards(summary: SellerListCounts | null | undefined) {
  if (!summary) return emptyCards;
  return {
    total: String(summary.total),
    active: String(summary.active),
    inactive: String(summary.inactive),
  };
}

export function applySellerListStatus<T extends { status: SellerListStatus; page: number }>(state: T, status: SellerListStatus): T {
  if (state.status === status) return state;
  return { ...state, status, page: 1 };
}

export function sellerCadastroShareUrl(
  venue: { id: string; name: string } | null | undefined,
  venueId: string,
  shareHost: string | null,
) {
  const houseName = venue?.id === venueId ? venue.name.trim() : "";
  if (!houseName) return null;
  return publicVenueSellerShareUrl(houseName, shareHost);
}
