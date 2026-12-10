import { api } from "@/lib/axios";
import type { SellerListCounts, SellerListStatus } from "@/lib/seller-list";
import type { PortalProjection } from "@/services/partner-portal.service";

export interface SellerInput {
  name: string;
  legalName: string;
  whatsapp: string;
  email: string | null;
  pix: string;
  document: string;
  holderName: string | null;
  partnerContactId: string | null;
  enabled: boolean;
  rateBps: number | null;
}

export interface SellerSummary {
  sellerId: string;
  name: string;
  partnerContactId: string | null;
  partnerName: string | null;
  enabled: boolean;
  rateBps: number | null;
  publicCode: string;
  version: number;
}

export interface Seller extends SellerSummary {
  legalName: string | null;
  whatsapp: string | null;
  email: string | null;
  pix: string | null;
  document: string | null;
  holderName: string | null;
}

export interface SellerPage {
  items: SellerSummary[];
  page: number;
  pageSize: number;
  total: number;
  summary?: SellerListCounts;
}

export function sellersPath(venueId: string, sellerId?: string) {
  const base = `/venues/${encodeURIComponent(venueId)}/sellers`;
  return sellerId ? `${base}/${encodeURIComponent(sellerId)}` : base;
}

export const sellerService = {
  async partners(venueId: string, q: string) {
    return (await api.get<{ items: Array<{ id: string; name: string }> }>(`${sellersPath(venueId)}/partner-options`, { params: { q } })).data.items;
  },
  async list(venueId: string, query: { q: string; page: number; status: SellerListStatus; summary: boolean }, signal?: AbortSignal) {
    return (await api.get<SellerPage>(sellersPath(venueId), {
      params: { q: query.q, page: query.page, status: query.status, summary: query.summary },
      signal,
    })).data;
  },
  async read(venueId: string, sellerId: string, signal?: AbortSignal) {
    return (await api.get<Seller>(sellersPath(venueId, sellerId), { signal })).data;
  },
  async create(venueId: string, data: SellerInput) {
    return (await api.post<Seller>(sellersPath(venueId), data)).data;
  },
  async update(venueId: string, seller: Seller, data: SellerInput) {
    return (await api.patch<Seller>(sellersPath(venueId, seller.sellerId), { ...data, expectedVersion: seller.version })).data;
  },
  async access(venueId: string, sellerId: string, signal?: AbortSignal) {
    return (await api.get<{ hasAccess: boolean; version: number }>(`${sellersPath(venueId, sellerId)}/access`, { signal })).data;
  },
  async issue(venueId: string, sellerId: string, rotate: boolean, expectedVersion: number) {
    return (await api.post<{ secret: string; expiresAt: string; version: number }>(`${sellersPath(venueId, sellerId)}/access`, { rotate, expectedVersion })).data;
  },
  async revoke(venueId: string, sellerId: string, version: number) {
    await api.delete(`${sellersPath(venueId, sellerId)}/access`, { headers: { "If-Match": String(version) } });
  },
  async preview(venueId: string, sellerId: string, signal?: AbortSignal) {
    return (await api.get<PortalProjection>(`${sellersPath(venueId, sellerId)}/preview`, { signal })).data;
  },
};
