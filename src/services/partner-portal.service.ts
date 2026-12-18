export type PortalItem = {
    ref: string;
    event: string;
    date: string;
    closed: boolean;
    rateBps: number;
    rateOrigin?: string;
    basis: string;
    amount: string;
    status: "OPEN" | "DUE" | "ZERO" | "PAID" | "VOID" | "REVIEW";
};

export type PortalProjection = {
    venue: { name: string; host: string };
    profile: { name: string; role: string | null; category: string | null };
    publicCode: string;
    linkTreeUrl?: string | null;
    rateBps: number | null;
    summary: {
        requests: number;
        closed: number;
        generated: string;
        void: string;
        paid: string;
        pending: string;
        review: string;
    };
    items: PortalItem[];
    nextCursor: string | null;
};

type FetchLike = typeof fetch;

function apiBase(): string {
    const raw = import.meta.env.VITE_API_URL ?? "";
    return String(raw).replace(/\/$/, "");
}

async function readJson(response: Response): Promise<PortalProjection | { session: string; expiresAt: string } | null> {
    if (!response.ok) return null;
    return response.json() as Promise<PortalProjection | { session: string; expiresAt: string }>;
}

export async function openFixedPartnerPortal(
    venueKey: string,
    contactId: string,
    fetchImpl: FetchLike = fetch,
): Promise<PortalProjection | "disabled" | null> {
    const params = new URLSearchParams({ venueKey, contactId });
    const response = await fetchImpl(`${apiBase()}/partner-portal/open?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
    });
    if (response.status === 404) return "disabled";
    const body = await readJson(response);
    if (!body || !("summary" in body)) return null;
    return body;
}

export async function openPartnerSession(
    input: { secret: string; venueKey: string; host: string },
    fetchImpl: FetchLike = fetch,
    scope: "partner" | "seller" = "partner",
): Promise<{ session: string; expiresAt: string } | null> {
    const response = await fetchImpl(`${apiBase()}/${scope}-portal/session`, {
        method: "POST",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            secret: input.secret,
            venueKey: input.venueKey,
            host: input.host,
        }),
    });
    const body = await readJson(response);
    if (!body || !("session" in body)) return null;
    return body;
}

export async function readPartnerPortal(
    session: string,
    cursor?: string | null,
    fetchImpl: FetchLike = fetch,
    scope: "partner" | "seller" = "partner",
): Promise<PortalProjection | null> {
    const params = new URLSearchParams();
    if (cursor) params.set("cursor", cursor);
    const query = params.toString();
    const response = await fetchImpl(`${apiBase()}/${scope}-portal/me${query ? `?${query}` : ""}`, {
        method: "GET",
        cache: "no-store",
        headers: { "x-partner-session": session },
    });
    const body = await readJson(response);
    if (!body || !("summary" in body)) return null;
    return body;
}

export async function copyIndication(url: string, write: (value: string) => Promise<void>): Promise<boolean> {
    if (url.includes("#k=") || /painel-(?:parceiro|vendedor)/.test(url)) return false;
    await write(url);
    return true;
}
