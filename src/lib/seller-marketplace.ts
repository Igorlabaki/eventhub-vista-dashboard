import { api } from "@/lib/axios";

const ACCOUNT_KEY = "@EventHub:sellerAccount";
export type SellerCapabilities = { account: boolean; discovery: boolean };
export type SellerAccountSession = {
  session: string;
  expiresAt: string;
  account: { id: string; displayName: string | null };
  capabilities: SellerCapabilities;
};

export class SellerMarketRequestError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly applicationId?: string) {
    super(message);
  }
}

export function storeSellerAccount(session: SellerAccountSession) {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(session));
}
export function readSellerAccount(): SellerAccountSession | null {
  try {
    const value = JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? "null") as SellerAccountSession | null;
    return value?.session && value.account?.id && Date.parse(value.expiresAt) > Date.now() ? value : null;
  } catch {
    return null;
  }
}
export function clearSellerAccount() {
  localStorage.removeItem(ACCOUNT_KEY);
}

type RequestOptions = { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown; key?: string; signal?: AbortSignal };
type ErrorPayload = { code?: string; message?: string; applicationId?: string };
export async function accountRequest<T>(path: string, session?: string, options: RequestOptions = {}): Promise<T> {
  const base = String(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
  const response = await fetch(`${base}/seller-account${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(session ? { "x-seller-session": session } : {}),
      ...(options.body === undefined ? {} : { "content-type": "application/json" }),
      ...(options.key ? { "Idempotency-Key": options.key } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null) as T & ErrorPayload | null;
  if (!response.ok || !payload) {
    throw new SellerMarketRequestError(response.status, payload?.code ?? "REQUEST_FAILED",
      payload?.message ?? "Não foi possível concluir a solicitação.", payload?.applicationId);
  }
  return payload;
}

export async function startSellerAccount(credential: string): Promise<SellerAccountSession | null> {
  try {
    return await accountRequest<SellerAccountSession>("/google", undefined, { method: "POST", body: { credential } });
  } catch (error) {
    if (error instanceof SellerMarketRequestError && (error.code === "FEATURE_DISABLED" || error.status === 404)) return null;
    throw error;
  }
}

export type MarketApi = <T>(path: string, options?: RequestOptions) => Promise<T>;

export function vendorMarketApi(session: string): MarketApi {
  return <T,>(path: string, options?: RequestOptions) => accountRequest<T>(path, session, options);
}

export function venueMarketApi(venueId: string): MarketApi {
  return async <T,>(path: string, options: RequestOptions = {}) => {
    try {
      const response = await api.request<T>({
        method: options.method ?? "GET", url: `/venues/${encodeURIComponent(venueId)}${path}`,
        signal: options.signal, data: options.body, headers: options.key ? { "Idempotency-Key": options.key } : undefined,
      });
      return response.data;
    } catch (error) {
      const response = (error as { response?: { status: number; data?: ErrorPayload } }).response;
      if (!response) throw error;
      throw new SellerMarketRequestError(response.status, response.data?.code ?? "REQUEST_FAILED",
        response.data?.message ?? "Não foi possível concluir a solicitação.", response.data?.applicationId);
    }
  };
}

export type MarketPage<T> = { items: T[]; nextCursor: string | null };
export type SellerSpace = {
  venueId: string;
  name: string;
  logoUrl?: string | null;
  slogan?: string | null;
  proposalPrimaryColor?: string | null;
  proposalSecondaryColor?: string | null;
  proposalTextColor?: string | null;
};
export type SellerSpaceLink = { venue: { name: string; host: string }; publicCode: string; linkTreeUrl?: string | null };
export type MarketSide = "SELLER" | "VENUE";
export type MarketStatus = "PENDING_RESPONSE" | "COUNTERED" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";
export type MarketAction = "accept" | "decline" | "counter" | "withdraw";
export type MarketReactivation = { partnershipId: string; version: number };
export type MarketOffer = { revision: number; rateBps: number; basisPolicy: string; actorKind: MarketSide; createdAt: string };
export type MarketApplication = {
  applicationId: string; venueId: string; venueName: string; sellerName: string;
  status: MarketStatus; initiatorKind: MarketSide; awaitingActorKind: MarketSide | null;
  version: number; offerRevision: number; offers: MarketOffer[]; actions: MarketAction[];
  reactivation?: MarketReactivation | null;
};
export type MarketNotice = { id: string; applicationId: string; kind: string; createdAt: string; read: boolean };
export type MarketNoticePage = MarketPage<MarketNotice> & { unreadCount: number };
export type ProfileMetrics = {
  state: "AVAILABLE" | "NEW" | "INSUFFICIENT_SAMPLE" | "UNAVAILABLE";
  windowStart: string; windowEnd: string; asOf: string;
  requests?: number; closed?: number; conversion?: { numerator: number; denominator: number };
};
export type MarketProfile = {
  id: string; name?: string; displayName?: string | null; city?: string | null; state?: string | null;
  logoUrl?: string | null; eventTypes?: string | null; maxGuest?: number; rentalRange?: string | null;
  metrics?: ProfileMetrics; photos?: string[];
};
export type MarketVenueProfile = Omit<SellerSpace, "venueId"> & Pick<MarketProfile, "id" | "city" | "state" | "eventTypes" | "maxGuest">;
export type MarketVenueSummary = { matchedSpaces: number; matchedCities: number; openApplications: number };
export type MarketVenuePage = MarketPage<MarketVenueProfile> & { summary: MarketVenueSummary };
export type SellerPublication = {
  version: number; displayName: string | null; city: string | null; state: string | null; eventTypes: string | null;
  discoverable: boolean; shareMetrics: boolean;
};
export type VenueRecruitment = {
  version: number; eventTypes: string | null; rentalRange: string | null;
  acceptingApplications: boolean; shareMetrics: boolean; shareSellerMetrics: boolean;
  linkTreeEnabled: boolean;
};

export const commissionBasisLabel = "Locação e horas extras após desconto, sem serviços adicionais. Permutas não geram comissão.";

export function toBasisPoints(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const rate = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return rate <= 10000 ? rate : null;
}

export function getSellerReturnPath(search: string) {
  const value = new URLSearchParams(search).get("voltar");
  if (!value || !/^\/vendedor(?:\/[^/\\?#]+){0,3}(?:\?[^\\#]*)?$/.test(value) || value.startsWith("/vendedor/entrar")) return "/vendedor";
  const destination = new URL(value, "https://eventhub.invalid");
  if (destination.origin !== "https://eventhub.invalid" || !/^\/vendedor(?:\/|$)/.test(destination.pathname) || destination.pathname === "/vendedor/entrar") return "/vendedor";
  return destination.pathname + destination.search;
}

export function sellerLoginTarget(path: string) {
  return `/vendedor/entrar?voltar=${encodeURIComponent(path)}`;
}
