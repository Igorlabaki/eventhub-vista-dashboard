import { useEffect, useState } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
    getPartner,
    savePartner,
} from "@/services/partners.service";
import { PartnerLedger } from "./PartnerLedger";
import {
    PartnerCard,
    formatRatePercent,
    partnerPortalLink,
    rateForSave,
    showPartnerCommission,
} from "@/types/partner";

export interface PartnerSettingsViewProps {
    visible: boolean;
    loading: boolean;
    card: PartnerCard | null;
    rateText: string;
    enabled: boolean;
    portalLink: string | null;
    copyMode: "idle" | "copied" | "manual";
    feedback: string | null;
    onRate: (value: string) => void;
    onEnabled: (value: boolean) => void;
    onSave: () => void;
    onCopy: () => void;
}

export function PartnerSettingsView({
    visible,
    loading,
    card,
    rateText,
    enabled,
    portalLink,
    copyMode,
    feedback,
    onRate,
    onEnabled,
    onSave,
    onCopy,
}: PartnerSettingsViewProps) {
    if (!visible) return null;
    return (
        <section className="space-y-3 rounded-2xl border bg-slate-50 p-4" aria-label="Comissão do parceiro">
            <h3 className="text-sm font-semibold">Comissão</h3>
            <p className="text-sm text-muted-foreground">
                O parceiro abre o próprio link. Esta ficha não entra na conta dele.
            </p>
            {loading ? (
                <div role="status" aria-busy="true" className="space-y-2">
                    <span className="sr-only">Carregando comissão...</span>
                    {[0, 1, 2].map((item) => <Skeleton key={item} className="h-8 motion-reduce:animate-none" />)}
                </div>
            ) : null}
            {!loading ? (
                <>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={enabled}
                            onChange={(event) => onEnabled(event.target.checked)}
                        />
                        Parceiro ativo
                    </label>
                    <label className="block text-sm">
                        Taxa (%)
                        <Input
                            value={rateText}
                            inputMode="decimal"
                            aria-label="Taxa"
                            onChange={(event) => onRate(event.target.value)}
                        />
                    </label>
                    {card?.publicCode ? (
                        <p className="text-sm">Código público: {card.publicCode}</p>
                    ) : (
                        <p className="text-sm">O código público aparece ao salvar.</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" onClick={onSave}>Salvar comissão</Button>
                        {portalLink ? (
                            <Button type="button" variant="outline" onClick={onCopy}>Copiar link</Button>
                        ) : null}
                    </div>
                    {portalLink ? (
                        <label className="block text-sm">
                            Link do parceiro
                            <Input
                                aria-label="Link do parceiro"
                                readOnly
                                value={portalLink}
                                onFocus={(event) => event.currentTarget.select()}
                            />
                        </label>
                    ) : null}
                    {copyMode === "copied" ? <p className="text-sm">Link copiado.</p> : null}
                    {copyMode === "manual" ? <p className="text-sm">Selecione o link e copie.</p> : null}
                    {feedback ? <p className="text-sm text-red-700">{feedback}</p> : null}
                </>
            ) : null}
        </section>
    );
}

interface PartnerSettingsProps {
    venueId: string;
    venueName: string;
    contactId?: string;
    contactType?: string;
    canManage: boolean;
    canPay?: boolean;
    canCorrect?: boolean;
    origin?: string;
}

export function PartnerSettings({
    venueId,
    venueName,
    contactId,
    contactType,
    canManage,
    canPay = false,
    canCorrect = false,
    origin = typeof window === "undefined" ? "" : window.location.origin,
}: PartnerSettingsProps) {
    const visible = showPartnerCommission(contactType, canManage) && Boolean(contactId);
    const ledgerVisible = contactType === "SUPPLIER" && Boolean(contactId) && (canPay || canCorrect);
    const [loading, setLoading] = useState(false);
    const [card, setCard] = useState<PartnerCard | null>(null);
    const [rateText, setRateText] = useState("");
    const [enabled, setEnabled] = useState(false);
    const [copyMode, setCopyMode] = useState<"idle" | "copied" | "manual">("idle");
    const [feedback, setFeedback] = useState<string | null>(null);
    const portalLink = card && contactId ? partnerPortalLink(venueName, contactId, origin) : null;

    useEffect(() => {
        setCopyMode("idle");
        setFeedback(null);
        if (!visible || !contactId) {
            setCard(null);
            return;
        }
        let active = true;
        setLoading(true);
        getPartner(venueId, contactId)
            .then((next) => {
                if (!active) return;
                setCard(next);
                setEnabled(next.enabled);
                setRateText(formatRatePercent(next.rateBps));
            })
            .catch((error: unknown) => {
                if (!active) return;
                if (axios.isAxiosError(error) && error.response?.status === 404) {
                    setCard(null);
                    setEnabled(false);
                    setRateText("");
                    return;
                }
                setFeedback("Não foi possível ler a comissão.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [visible, venueId, contactId]);

    const applySaved = (saved: { enabled: boolean; rateBps: number | null; version: number }, previous: PartnerCard | null) => {
        setCard({
            enabled: saved.enabled,
            rateBps: saved.rateBps,
            version: saved.version,
            hasAccess: previous?.hasAccess ?? false,
            publicCode: previous?.publicCode ?? "",
        });
        setEnabled(saved.enabled);
        setRateText(formatRatePercent(saved.rateBps));
    };

    const onSave = () => {
        if (!contactId) return;
        const rate = rateForSave(enabled, rateText);
        if (!rate.ok) {
            setFeedback(rate.message);
            return;
        }
        setFeedback(null);
        savePartner(venueId, contactId, {
            enabled,
            rateBps: rate.rateBps,
            expectedVersion: card?.version ?? 0,
        }).then((saved) => {
            getPartner(venueId, contactId)
                .then((fresh) => {
                    setCard(fresh);
                    setEnabled(fresh.enabled);
                    setRateText(formatRatePercent(fresh.rateBps));
                })
                .catch(() => applySaved(saved, card));
        }).catch(() => setFeedback("Não foi possível salvar a comissão."));
    };

    const onCopy = () => {
        if (!portalLink) return;
        const done = (mode: "copied" | "manual") => setCopyMode(mode);
        if (!navigator.clipboard?.writeText) {
            done("manual");
            return;
        }
        navigator.clipboard.writeText(portalLink).then(() => done("copied")).catch(() => done("manual"));
    };

    return (
        <>
        <PartnerSettingsView
            visible={visible}
            loading={loading}
            card={card}
            rateText={rateText}
            enabled={enabled}
            portalLink={portalLink}
            copyMode={copyMode}
            feedback={feedback}
            onRate={setRateText}
            onEnabled={setEnabled}
            onSave={onSave}
            onCopy={onCopy}
        />
        {ledgerVisible && contactId ? (
            <PartnerLedger
                venueId={venueId}
                contactId={contactId}
                canPay={canPay}
                canCorrect={canCorrect}
            />
        ) : null}
        </>
    );
}
