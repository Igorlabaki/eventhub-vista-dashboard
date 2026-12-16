export interface PartnerCard {
    enabled: boolean;
    rateBps: number | null;
    version: number;
    hasAccess: boolean;
    publicCode: string;
}

export interface PartnerSaved {
    enabled: boolean;
    rateBps: number | null;
    version: number;
}

export interface PartnerIssued {
    secret: string;
    expiresAt: string;
    version: number;
}

export interface PartnerLedgerMovement {
    movementId: string;
    kind: "PAY" | "REVERSE";
    amount: string;
    effectiveDate: string;
    actorId: string;
    createdAt: string;
    reversesId: string | null;
    reason: string | null;
}

export interface PartnerLedgerItem {
    commissionId: string;
    version: number;
    status: string;
    amount: string;
    movements: PartnerLedgerMovement[];
}

export interface PartnerLedgerSummary {
    asOf: string;
    generated: string;
    generatedValid: string;
    void: string;
    paid: string;
    pending: string;
    review: string;
}

export interface PartnerLedgerData {
    summary: PartnerLedgerSummary;
    items: PartnerLedgerItem[];
    nextCursor: string | null;
}

export interface PartnerPaymentResult {
    movementId: string;
    status: "PAID";
    version: number;
}

export interface PartnerCorrectionResult {
    movementId: string;
    reversesId: string;
    status: "DUE" | "REVIEW";
    version: number;
}

export function showPartnerCommission(type: string | undefined, canManage: boolean): boolean {
    return canManage && type === "SUPPLIER";
}

export function parseRatePercent(raw: string): { ok: true; rateBps: number } | { ok: false; message: string } {
    const text = raw.trim().replace("%", "").replace(",", ".");
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) {
        return { ok: false, message: "Use de 0% a 100%, com no máximo duas casas." };
    }
    const [whole, frac = ""] = text.split(".");
    const rateBps = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
    if (rateBps > 10000) {
        return { ok: false, message: "A taxa fica entre 0% e 100%." };
    }
    return { ok: true, rateBps };
}

export function rateForSave(
    enabled: boolean,
    raw: string,
): { ok: true; rateBps: number | null } | { ok: false; message: string } {
    if (!raw.trim()) {
        if (enabled) return { ok: false, message: "Ativar exige taxa definida." };
        return { ok: true, rateBps: null };
    }
    return parseRatePercent(raw);
}

export function sellerRateOrigin(origin?: string | null) {
    switch (origin) {
        case "GENERAL": return "Padrão geral";
        case "CATEGORY": return "Padrão da categoria";
        case "INCENTIVE": return "Incentivo";
        default: return "";
    }
}

export function formatRatePercent(rateBps: number | null): string {
    if (rateBps == null) return "";
    const whole = Math.trunc(rateBps / 100);
    const frac = Math.abs(rateBps % 100);
    if (frac === 0) return String(whole);
    return `${whole}.${String(frac).padStart(2, "0").replace(/0$/, "")}`;
}

export function partnerAccessLink(venueName: string, secret: string, origin: string): string {
    const path = `/espaco/${encodeURIComponent(venueName)}/painel-parceiro`;
    return `${origin}${path}#k=${encodeURIComponent(secret)}`;
}

export function partnerPortalLink(venueName: string, contactId: string, origin: string): string {
    const path = `/espaco/${encodeURIComponent(venueName)}/painel-parceiro`;
    return `${origin}${path}?parceiro=${encodeURIComponent(contactId)}`;
}
