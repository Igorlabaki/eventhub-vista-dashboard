import { FormEvent, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
    confirmPartnerPayment,
    correctPartnerPayment,
    getPartnerLedger,
} from "@/services/partners.service";
import { PartnerLedgerItem } from "@/types/partner";
import { notifyError } from "@/lib/user-feedback";
import {
    acceptLedger,
    failCorrection,
    failPayment,
    formatCommissionCents,
    formatCivilDate,
    idleLedger,
    LedgerUi,
    openPayTarget,
    requestCorrection,
    requestPayment,
    reversiblePayment,
    todayCivilDate,
} from "./partner-ledger";

const STATUSES = ["", "DUE", "PAID", "REVIEW", "VOID", "ZERO"] as const;

const STATUS_LABEL: Record<string, string> = {
    DUE: "A receber",
    PAID: "Recebido",
    REVIEW: "Em revisão",
    VOID: "Anulada",
    ZERO: "Sem valor",
};

interface PartnerLedgerViewProps {
    loading: boolean;
    ui: LedgerUi;
    canPay: boolean;
    canCorrect: boolean;
    status: string;
    from: string;
    to: string;
    reason: string;
    onStatus: (value: string) => void;
    onFrom: (value: string) => void;
    onTo: (value: string) => void;
    onReason: (value: string) => void;
    onConfirm: (item: PartnerLedgerItem) => void;
    onCorrect: (item: PartnerLedgerItem) => void;
    onNext: () => void;
}

export function PartnerLedgerView({
    loading,
    ui,
    canPay,
    canCorrect,
    status,
    from,
    to,
    reason,
    onStatus,
    onFrom,
    onTo,
    onReason,
    onConfirm,
    onCorrect,
    onNext,
}: PartnerLedgerViewProps) {
    const summary = ui.ledger?.summary;
    return (
        <section className="space-y-3 rounded-2xl border bg-slate-50 p-4" aria-label="Extrato do parceiro">
            <h3 className="text-sm font-semibold">Extrato</h3>
            <p className="text-sm text-muted-foreground">
                Confirme somente um repasse que já aconteceu fora do EventHub. O saldo muda depois da confirmação.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="block text-sm">
                    Situação
                    <select
                        className="mt-1 h-10 w-full rounded-md border bg-background px-2 text-sm"
                        aria-label="Filtrar situação"
                        value={status}
                        onChange={(event) => onStatus(event.target.value)}
                    >
                        <option value="">Todas</option>
                        {STATUSES.filter(Boolean).map((value) => (
                            <option key={value} value={value}>{STATUS_LABEL[value]}</option>
                        ))}
                    </select>
                </label>
                <label className="block text-sm">
                    De
                    <Input aria-label="Data inicial" type="date" value={from} onChange={(event) => onFrom(event.target.value)} />
                </label>
                <label className="block text-sm">
                    Até
                    <Input aria-label="Data final" type="date" value={to} onChange={(event) => onTo(event.target.value)} />
                </label>
            </div>
            {loading ? (
                <div role="status" aria-busy="true" className="space-y-2">
                    <span className="sr-only">Carregando extrato...</span>
                    {[0, 1, 2].map((item) => <Skeleton key={item} className="h-8 motion-reduce:animate-none" />)}
                </div>
            ) : null}
            {summary ? (
                <dl className="grid grid-cols-2 gap-2 md:grid-cols-3">
                    <LedgerTotal label="Gerado" value={summary.generated} />
                    <LedgerTotal label="Válido" value={summary.generatedValid} />
                    <LedgerTotal label="Anulado" value={summary.void} />
                    <LedgerTotal label="Recebido" value={summary.paid} />
                    <LedgerTotal label="A receber" value={summary.pending} />
                    <LedgerTotal label="Em revisão" value={summary.review} />
                </dl>
            ) : null}
            <ul className="space-y-2">
                {(ui.ledger?.items ?? []).map((item) => {
                    const payment = reversiblePayment(item);
                    return (
                        <li key={item.commissionId} className="space-y-2 rounded-xl border bg-background p-3">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <p className="text-sm font-medium">{STATUS_LABEL[item.status] ?? item.status}</p>
                                <p className="text-sm">{formatCommissionCents(item.amount)}</p>
                            </div>
                            <ul className="space-y-1">
                                {item.movements.map((line) => (
                                    <li key={line.movementId} className="text-sm text-muted-foreground">
                                        {line.kind === "PAY" ? "Baixa" : "Correção"} em {formatCivilDate(line.effectiveDate)}
                                        {" · "}{formatCommissionCents(line.amount)}
                                        {" · responsável "}{line.actorId}
                                        {line.reason ? ` · ${line.reason}` : ""}
                                    </li>
                                ))}
                            </ul>
                            {canPay && openPayTarget(item) ? (
                                <Button type="button" className="w-full sm:w-auto" disabled={ui.inFlight} onClick={() => onConfirm(item)}>
                                    Confirmar repasse
                                </Button>
                            ) : null}
                            {item.status === "REVIEW" ? (
                                <p className="text-sm">Baixa bloqueada em revisão.</p>
                            ) : null}
                            {canCorrect && payment ? (
                                <form
                                    className="space-y-2"
                                    onSubmit={(event: FormEvent) => {
                                        event.preventDefault();
                                        onCorrect(item);
                                    }}
                                >
                                    <label className="block text-sm">
                                        Motivo da correção
                                        <Input
                                            aria-label="Motivo da correção"
                                            aria-invalid={ui.reasonError ? true : undefined}
                                            value={reason}
                                            onChange={(event) => onReason(event.target.value)}
                                        />
                                    </label>
                                    <Button type="submit" variant="outline" className="w-full sm:w-auto" disabled={ui.inFlight}>
                                        Registrar correção
                                    </Button>
                                </form>
                            ) : null}
                        </li>
                    );
                })}
            </ul>
            {ui.reasonError ? <p className="text-sm text-red-700" role="alert">{ui.reasonError}</p> : null}
            {ui.error ? <p className="text-sm text-red-700" role="alert">{ui.error}</p> : null}
            {ui.ledger?.nextCursor ? (
                <Button type="button" variant="outline" onClick={onNext}>Próxima página</Button>
            ) : null}
        </section>
    );
}

function LedgerTotal({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl border bg-background p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-medium">{formatCommissionCents(value)}</dd>
        </div>
    );
}

export function PartnerLedger({
    venueId,
    contactId,
    canPay,
    canCorrect,
    scope = "partner",
}: {
    venueId: string;
    contactId: string;
    canPay: boolean;
    canCorrect: boolean;
    scope?: "partner" | "seller";
}) {
    const [ui, setUi] = useState<LedgerUi>(idleLedger);
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [cursor, setCursor] = useState<string | undefined>(undefined);
    const [reason, setReason] = useState("");
    const uiRef = useRef(ui);
    uiRef.current = ui;

    useEffect(() => {
        let active = true;
        setLoading(true);
        getPartnerLedger(venueId, contactId, {
            status: status || undefined,
            from: from || undefined,
            to: to || undefined,
            cursor,
        }, scope).then((ledger) => {
            if (!active) return;
            setUi((current) => acceptLedger(current, ledger));
        }).catch((error: unknown) => {
            if (!active) return;
            notifyError(error, { fallback: "Não foi possível ler o extrato." });
            setUi((current) => ({ ...current, error: "Não foi possível ler o extrato." }));
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => {
            active = false;
        };
    }, [venueId, contactId, status, from, to, cursor, scope]);

    const reload = () => {
        setCursor(undefined);
        setUi((current) => ({ ...current, inFlight: false }));
        getPartnerLedger(venueId, contactId, {
            status: status || undefined,
            from: from || undefined,
            to: to || undefined,
        }, scope).then((ledger) => setUi((current) => acceptLedger(current, ledger))).catch(() => {
            setUi((current) => failPayment(current));
        });
    };

    const onConfirm = (item: PartnerLedgerItem) => {
        const attempt = requestPayment(uiRef.current, crypto.randomUUID());
        uiRef.current = attempt.state;
        setUi(attempt.state);
        if (!attempt.send) return;
        confirmPartnerPayment(venueId, contactId, item.commissionId, attempt.key, {
            expectedVersion: item.version,
            amount: item.amount,
            effectiveDate: todayCivilDate(),
        }, scope).then(() => reload()).catch((error: unknown) => {
            const statusCode = axios.isAxiosError(error) ? error.response?.status ?? null : null;
            if (statusCode === 409) {
                notifyError(error, { fallback: "Atualize o extrato." });
                setUi((current) => ({ ...current, inFlight: false, payKey: null, error: "Atualize o extrato." }));
                reload();
                return;
            }
            notifyError(error, { fallback: "Não foi possível confirmar o repasse. O saldo não mudou." });
            setUi((current) => failPayment({ ...current, payKey: attempt.key }));
        });
    };

    const onCorrect = (item: PartnerLedgerItem) => {
        const payment = reversiblePayment(item);
        const attempt = requestCorrection(uiRef.current, reason, crypto.randomUUID());
        uiRef.current = attempt.state;
        setUi(attempt.state);
        if (!attempt.send || !payment) return;
        correctPartnerPayment(venueId, contactId, payment.movementId, attempt.key, {
            expectedVersion: item.version,
            reason: reason.trim(),
            effectiveDate: todayCivilDate(),
        }, scope).then(() => {
            setReason("");
            reload();
        }).catch((error: unknown) => {
            const statusCode = axios.isAxiosError(error) ? error.response?.status ?? null : null;
            if (statusCode === 409) {
                notifyError(error, { fallback: "Atualize o extrato." });
                setUi((current) => ({ ...current, inFlight: false, correctKey: null, error: "Atualize o extrato." }));
                reload();
                return;
            }
            notifyError(error, { fallback: "Não foi possível registrar a correção. O saldo não mudou." });
            setUi((current) => failCorrection({ ...current, correctKey: attempt.key }));
        });
    };

    return (
        <PartnerLedgerView
            loading={loading}
            ui={ui}
            canPay={canPay}
            canCorrect={canCorrect}
            status={status}
            from={from}
            to={to}
            reason={reason}
            onStatus={(value) => {
                setCursor(undefined);
                setStatus(value);
            }}
            onFrom={(value) => {
                setCursor(undefined);
                setFrom(value);
            }}
            onTo={(value) => {
                setCursor(undefined);
                setTo(value);
            }}
            onReason={setReason}
            onConfirm={onConfirm}
            onCorrect={onCorrect}
            onNext={() => setCursor(ui.ledger?.nextCursor ?? undefined)}
        />
    );
}
