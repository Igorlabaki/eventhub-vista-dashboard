import { api } from "@/lib/axios";
import { sellersPath } from "@/services/sellers.service";
import {
    PartnerCard,
    PartnerCorrectionResult,
    PartnerIssued,
    PartnerLedgerData,
    PartnerPaymentResult,
    PartnerSaved,
} from "@/types/partner";

function partnerPath(venueId: string, contactId: string, scope: "partner" | "seller" = "partner"): string {
    if (scope === "seller") return sellersPath(venueId, contactId);
    return `/venues/${encodeURIComponent(venueId)}/partners/${encodeURIComponent(contactId)}`;
}

export async function getPartner(venueId: string, contactId: string): Promise<PartnerCard> {
    const response = await api.get<PartnerCard>(partnerPath(venueId, contactId));
    return response.data;
}

export async function savePartner(
    venueId: string,
    contactId: string,
    body: { enabled: boolean; rateBps: number | null; expectedVersion: number },
): Promise<PartnerSaved> {
    const response = await api.put<PartnerSaved>(partnerPath(venueId, contactId), body);
    return response.data;
}

export async function issuePartnerAccess(
    venueId: string,
    contactId: string,
    body: { rotate: boolean; expectedVersion: number },
): Promise<PartnerIssued> {
    const response = await api.post<PartnerIssued>(`${partnerPath(venueId, contactId)}/access`, body);
    return response.data;
}

export async function getPartnerLedger(
    venueId: string,
    contactId: string,
    query: { status?: string; from?: string; to?: string; cursor?: string } = {},
    scope: "partner" | "seller" = "partner",
): Promise<PartnerLedgerData> {
    const response = await api.get<PartnerLedgerData>(`${partnerPath(venueId, contactId, scope)}/ledger`, {
        params: query,
    });
    return response.data;
}

export async function confirmPartnerPayment(
    venueId: string,
    contactId: string,
    commissionId: string,
    idempotencyKey: string,
    body: { expectedVersion: number; amount: string; effectiveDate: string; method?: string; note?: string },
    scope: "partner" | "seller" = "partner",
): Promise<PartnerPaymentResult> {
    const response = await api.post<PartnerPaymentResult>(
        `${partnerPath(venueId, contactId, scope)}/commissions/${encodeURIComponent(commissionId)}/payments`,
        body,
        { headers: { "Idempotency-Key": idempotencyKey } },
    );
    return response.data;
}

export async function correctPartnerPayment(
    venueId: string,
    contactId: string,
    movementId: string,
    idempotencyKey: string,
    body: { expectedVersion: number; reason: string; effectiveDate: string },
    scope: "partner" | "seller" = "partner",
): Promise<PartnerCorrectionResult> {
    const response = await api.post<PartnerCorrectionResult>(
        `${partnerPath(venueId, contactId, scope)}/payments/${encodeURIComponent(movementId)}/reversals`,
        body,
        { headers: { "Idempotency-Key": idempotencyKey } },
    );
    return response.data;
}

export async function revokePartnerAccess(
    venueId: string,
    contactId: string,
    version: number,
): Promise<void> {
    await api.delete(`${partnerPath(venueId, contactId)}/access`, {
        headers: { "If-Match": String(version) },
    });
}
