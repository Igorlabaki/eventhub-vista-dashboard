import type { PortalItem, PortalProjection } from "@/services/partner-portal.service";
import type { NotificationListSummary } from "@/types/notification";
import { z } from "zod";
import { accountRequest, clearSellerAccount, readSellerAccount, SellerMarketRequestError } from "@/lib/seller-marketplace";

export const SELLER_SESSION_KEY = "@EventHub:sellerSession";
export const SELLER_SELECTION_KEY = "@EventHub:sellerSelection";

export type SellerVenueChoice = { venueId: string; venueName: string };

export type SellerPanelSession = {
  session: string;
  expiresAt: string;
  venueId: string;
  venueName: string;
};

export type SellerLoginResult =
  | { session: string; expiresAt: string; venue: SellerVenueChoice }
  | { venues: SellerVenueChoice[]; selection: string };

const sellerVenueChoice = z.object({
  venueId: z.string().min(1),
  venueName: z.string(),
});

const sellerLoginResult = z.union([
  z.object({
    session: z.string().min(1),
    expiresAt: z.string().min(1),
    venue: sellerVenueChoice,
  }),
  z.object({
    venues: z.array(sellerVenueChoice).min(1),
    selection: z.string().min(1),
  }),
]);

function apiBase(): string {
  return String(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
}

export function sellerGoogleBody(credential: string): string {
  return JSON.stringify({ credential });
}

export function readSellerSession(storage: Pick<Storage, "getItem"> = localStorage): SellerPanelSession | null {
  const raw = storage.getItem(SELLER_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SellerPanelSession;
    if (!parsed.session || !parsed.venueId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSellerSession(value: SellerPanelSession, storage: Pick<Storage, "setItem"> = localStorage): void {
  storage.setItem(SELLER_SESSION_KEY, JSON.stringify(value));
}

export function clearSellerSession(storage: Pick<Storage, "removeItem"> = localStorage): void {
  storage.removeItem(SELLER_SESSION_KEY);
  storage.removeItem(SELLER_SELECTION_KEY);
}

export function sellerSpaceAccess(venueId: string) {
  const account = readSellerAccount();
  if (account) return { mode: "account" as const, session: account.session, venueId };
  if (typeof localStorage === "undefined") return null;
  const legacy = readSellerSession();
  return legacy?.venueId === venueId ? { mode: "legacy" as const, session: legacy.session, venueId } : null;
}

type SellerSpaceAccess = NonNullable<ReturnType<typeof sellerSpaceAccess>>;

export async function loadSellerSpace<T>(
  access: SellerSpaceAccess, path: string, legacy: (session: string) => Promise<T>,
  options?: { method: "POST"; body: unknown },
): Promise<T | "denied" | "space-denied"> {
  if (access.mode === "legacy") return legacy(access.session);
  try {
    return await accountRequest<T>(`/spaces/${encodeURIComponent(access.venueId)}${path}`, access.session, options);
  } catch (error) {
    if (error instanceof SellerMarketRequestError && error.status === 401) {
      if (readSellerAccount()?.session === access.session) clearSellerAccount();
      return "denied";
    }
    if (error instanceof SellerMarketRequestError && error.status === 404) return "space-denied";
    throw error;
  }
}

export function routeAfterSellerLogin(result: SellerLoginResult): string {
  if ("session" in result) return `/vendedor/${result.venue.venueId}`;
  return "/vendedor";
}

async function readJson(response: Response): Promise<SellerLoginResult | PortalProjection | null> {
  if (!response.ok) return null;
  return response.json() as Promise<SellerLoginResult | PortalProjection>;
}

export async function loginSellerGoogle(
  credential: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SellerLoginResult | "denied"> {
  const response = await fetchImpl(`${apiBase()}/seller-auth/google`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: sellerGoogleBody(credential),
  });
  if (response.status === 401 || response.status === 403 || response.status === 429) return "denied";
  if (!response.ok) throw new Error("Falha na autenticação do vendedor.");
  return sellerLoginResult.parse(await response.json()) as SellerLoginResult;
}

export async function chooseSellerVenue(
  selection: string,
  venueId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Extract<SellerLoginResult, { session: string }> | "denied"> {
  const response = await fetchImpl(`${apiBase()}/seller-auth/venue`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ selection, venueId }),
  });
  if (!response.ok) return "denied";
  const body = await readJson(response);
  if (!body || !("session" in body)) return "denied";
  return body as Extract<SellerLoginResult, { session: string }>;
}

export type SellerReport = {
  requests: number;
  closed: number;
  generated: string;
  pending: string;
  paid: string;
};

export type SellerNoticeItem = {
  id: string;
  kind: string;
  text: string;
  createdAt: string;
  read: boolean;
  reference?: string | null;
};

export type SellerNoticePage = {
  items: SellerNoticeItem[];
  summary: NotificationListSummary & { total: number; read: number };
  total: number;
  page: number;
  totalPages: number;
};

export type SellerNoticeQuery = {
  q: string;
  type: "all" | "proposal" | "commission" | "access" | "incentive";
  read: "all" | "read" | "unread";
  page: number;
};

export const defaultSellerNoticeQuery: SellerNoticeQuery = { q: "", type: "all", read: "all", page: 1 };

export type SellerNoticeReadAction = { ids: string[] } | { all: true };

let legacyNoticeSession: { session: string; version: number } | undefined;

export function sellerNoticeScope(access: SellerSpaceAccess | null) {
  if (access?.mode !== "legacy") return readSellerAccount()?.account.id ?? "";
  if (legacyNoticeSession?.session !== access.session) {
    legacyNoticeSession = { session: access.session, version: (legacyNoticeSession?.version ?? 0) + 1 };
  }
  return `legacy-${legacyNoticeSession.version}`;
}

export function sellerNoticeKey(access: SellerSpaceAccess | null) {
  return ["seller-market", sellerNoticeScope(access), "space-notices", access?.venueId] as const;
}

function sellerNoticeParams(query: SellerNoticeQuery) {
  return new URLSearchParams({ q: query.q, type: query.type, read: query.read, page: String(query.page) });
}

export function sellerReportQuery(year: string, month: string): string {
  return `year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`;
}

export async function readSellerReport(
  session: string,
  year: string,
  month: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SellerReport | "denied" | "error"> {
  const response = await fetchImpl(`${apiBase()}/seller-auth/reports?${sellerReportQuery(year, month)}`, {
    method: "GET",
    headers: { "x-seller-session": session },
  });
  if (response.status === 401) return "denied";
  if (!response.ok) return "error";
  const body = await response.json() as SellerReport;
  if (typeof body.requests !== "number") return "error";
  return body;
}

async function readSellerNotices(
  session: string,
  query: SellerNoticeQuery,
  fetchImpl: typeof fetch = fetch,
): Promise<SellerNoticePage | "denied" | "error"> {
  const params = sellerNoticeParams(query);
  const response = await fetchImpl(`${apiBase()}/seller-auth/notices?${params.toString()}`, {
    method: "GET",
    headers: { "x-seller-session": session },
  });
  if (response.status === 401) return "denied";
  if (!response.ok) return "error";
  const body = await response.json() as SellerNoticePage;
  if (!Array.isArray(body.items)) return "error";
  return body;
}

export async function loadSellerNotices(access: SellerSpaceAccess, query: SellerNoticeQuery) {
  const result = await loadSellerSpace(access, `/notices?${sellerNoticeParams(query)}`, (session) => readSellerNotices(session, query));
  if (result === "error") throw new Error("Não foi possível carregar as notificações.");
  return result;
}

async function markSellerNoticeRead(
  session: string,
  body: SellerNoticeReadAction,
  fetchImpl: typeof fetch = fetch,
): Promise<"ok" | "denied"> {
  const response = await fetchImpl(`${apiBase()}/seller-auth/notices/read`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-seller-session": session },
    body: JSON.stringify(body),
  });
  if (response.status === 401) return "denied";
  if (!response.ok) throw new Error("Não foi possível marcar as notificações como lidas.");
  return "ok";
}

export function updateSellerNoticesRead(access: SellerSpaceAccess, body: SellerNoticeReadAction) {
  return loadSellerSpace(access, "/notices/read", (session) => markSellerNoticeRead(session, body), { method: "POST", body });
}

export function loadSellerNoticeProposal(access: SellerSpaceAccess, id: string) {
  const path = `/notices/${encodeURIComponent(id)}/proposal`;
  return loadSellerSpace(access, path, async (session): Promise<{ proposal: PortalItem | null } | "denied" | "error"> => {
    const response = await fetch(`${apiBase()}/seller-auth${path}`, { headers: { "x-seller-session": session } });
    if (response.status === 401) return "denied";
    if (!response.ok) return "error";
    return response.json();
  });
}

const sellerCommissionItem = z.object({
  ref: z.string(),
  event: z.string(),
  closedDate: z.string(),
  rateBps: z.number(),
  amount: z.string(),
  pendingAmount: z.string(),
  status: z.enum(["DUE", "PAID"]),
});

export const sellerCommissionPage = z.object({
  items: z.array(sellerCommissionItem),
  nextCursor: z.string().nullable(),
});

export type SellerCommissionPage = z.infer<typeof sellerCommissionPage>;

export function sellerCommissionPath(cursor?: string) {
  const params = new URLSearchParams({ limit: "20" });
  if (cursor) params.set("cursor", cursor);
  return `/commissions?${params}`;
}

export async function readSellerCommissions(
  session: string,
  cursor?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SellerCommissionPage | "denied"> {
  const response = await fetchImpl(`${apiBase()}/seller-auth${sellerCommissionPath(cursor)}`, {
    headers: { "x-seller-session": session },
  });
  if (response.status === 401) return "denied";
  if (!response.ok) throw new Error("Não foi possível carregar as comissões.");
  return sellerCommissionPage.parse(await response.json());
}

export async function readSellerOverview(
  session: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PortalProjection | "denied"> {
  const response = await fetchImpl(`${apiBase()}/seller-auth/me`, {
    method: "GET",
    headers: { "x-seller-session": session },
  });
  if (response.status === 401) return "denied";
  const body = await readJson(response);
  if (!body || !("summary" in body)) return "denied";
  return body;
}
