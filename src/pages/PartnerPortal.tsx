import { notifySuccess } from "@/lib/user-feedback";
import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { AlertCircle, BadgeCheck, Calendar, CheckCircle2, ClipboardList, Clock, Percent, Wallet } from "lucide-react";
import { PartnerPublicCard } from "@/components/proposal/PartnerPublicCard";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { attachReferralCode } from "@/lib/referral-capture";
import { publicVenueBudgetFormPath, publicVenueBudgetFormShareUrl } from "@/lib/public-venue-presentation";
import { shouldResolvePublicLinksHost } from "@/lib/public-venue-links";
import {
    copyIndication,
    openFixedPartnerPortal,
    type PortalItem,
    type PortalProjection,
} from "@/services/partner-portal.service";

const STATUS_LABEL: Record<PortalItem["status"], string> = {
    OPEN: "Em aberto",
    DUE: "A receber",
    ZERO: "Sem valor",
    PAID: "Recebido",
    VOID: "Anulado",
    REVIEW: "Em revisão",
};

function money(cents: string): string {
    const value = BigInt(cents);
    const negative = value < 0n;
    const abs = negative ? -value : value;
    const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const fraction = (abs % 100n).toString().padStart(2, "0");
    return `${negative ? "-" : ""}R$ ${whole},${fraction}`;
}

function percent(bps: number | null): string {
    if (bps === null) return "—";
    return `${(bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

export function indicationShareUrl(projection: Pick<PortalProjection, "venue" | "publicCode">, pageOrigin?: string | null): string {
    const venueHost = projection.venue.host?.trim() ?? "";
    if (shouldResolvePublicLinksHost(venueHost)) {
        return publicVenueBudgetFormShareUrl(projection.venue.name, venueHost, projection.publicCode);
    }
    const origin = pageOriginOf(pageOrigin);
    if (origin) {
        return attachReferralCode(`${origin}${publicVenueBudgetFormPath(projection.venue.name)}`, projection.publicCode);
    }
    return publicVenueBudgetFormShareUrl(projection.venue.name, venueHost || null, projection.publicCode);
}

function pageOriginOf(value: string | null | undefined): string {
    const raw = value?.trim() ?? "";
    if (!raw) return "";
    try {
        return new URL(raw).origin;
    } catch {
        return "";
    }
}

export function PartnerPortalShell({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-eventhub-background">
            <div className="flex h-16 items-center px-4">
                <Calendar className="h-8 w-8 text-eventhub-primary" aria-hidden="true" />
                <span className="ml-2 text-2xl font-bold text-eventhub-primary">EventHub</span>
            </div>
            {children}
        </div>
    );
}

export function PartnerPortalDenied({ message = "Acesso desativado." }: { message?: string }) {
    return (
        <PartnerPortalShell>
            <main className="mx-auto flex w-full max-w-md flex-col px-4 py-8">
                <p>{message}</p>
            </main>
        </PartnerPortalShell>
    );
}

const SUMMARY_CARDS: Array<{
    key: "requests" | "closed" | "generated" | "pending" | "paid" | "review";
    label: string;
    icon: typeof ClipboardList;
    iconClass: string;
    money: boolean;
}> = [
    { key: "requests", label: "Orçamentos", icon: ClipboardList, iconClass: "bg-violet-100 text-violet-600", money: false },
    { key: "closed", label: "Fechados", icon: CheckCircle2, iconClass: "bg-emerald-100 text-emerald-600", money: false },
    { key: "generated", label: "Gerado", icon: Wallet, iconClass: "bg-emerald-100 text-emerald-600", money: true },
    { key: "pending", label: "Pendente", icon: Clock, iconClass: "bg-amber-100 text-amber-700", money: true },
    { key: "paid", label: "Recebido", icon: BadgeCheck, iconClass: "bg-emerald-100 text-emerald-600", money: true },
    { key: "review", label: "Revisão", icon: AlertCircle, iconClass: "bg-violet-100 text-violet-600", money: true },
];

function summaryValue(projection: PortalProjection, card: (typeof SUMMARY_CARDS)[number]): string {
    const value = projection.summary[card.key];
    return card.money ? money(String(value)) : String(value);
}

export function PartnerPortalView({ projection, onNext, loadingMore, loadingMoreFallback }: {
    projection: PortalProjection;
    onNext?: () => void;
    loadingMore?: boolean;
    loadingMoreFallback?: ReactNode;
}) {
    const shareUrl = indicationShareUrl(projection, typeof window === "undefined" ? null : window.location.origin);
    const role = [projection.profile.role, projection.profile.category].filter(Boolean).join(" · ");

    async function share() {
        const wrote = await copyIndication(shareUrl, (value) => navigator.clipboard.writeText(value));
        if (!wrote) return;
        notifySuccess({ title: "Link copiado", description: "O endereço está na área de transferência." });
    }

    return (
        <PartnerPortalShell>
        <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
            <PartnerPublicCard variant="public" name={projection.profile.name} description={role || null} />
            <article className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
                    <Percent className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                    <p className="text-sm text-muted-foreground">Taxa atual</p>
                    <p className="text-2xl font-semibold tracking-tight">{percent(projection.rateBps)}</p>
                </div>
            </article>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {SUMMARY_CARDS.map((card) => (
                    <article key={card.label} className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
                        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconClass}`}>
                            <card.icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground">{card.label}</p>
                            <p className="text-2xl font-semibold tracking-tight">{summaryValue(projection, card)}</p>
                        </div>
                    </article>
                ))}
            </section>
            <ul className="flex flex-col gap-3">
                {projection.items.length === 0 ? (
                    <li className="rounded-2xl border bg-white px-5 py-4 text-sm text-muted-foreground">Nenhum orçamento ainda</li>
                ) : projection.items.map((item) => (
                    <li key={item.ref} className="flex flex-col gap-1 rounded-2xl border bg-white px-5 py-4">
                        <span className="font-semibold">{item.event}</span>
                        <span>{item.date}</span>
                        <span>Taxa histórica {percent(item.rateBps)}</span>
                        <span className="text-lg font-semibold">{money(item.amount)}</span>
                        <span className="w-fit rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{STATUS_LABEL[item.status]}</span>
                    </li>
                ))}
            </ul>
            {onNext && projection.nextCursor && (
                <>
                    {loadingMore && loadingMoreFallback}
                    <button type="button" className="rounded-md border bg-white p-2" onClick={onNext} disabled={loadingMore}>
                        {loadingMore && !loadingMoreFallback ? "Carregando…" : "Carregar mais orçamentos"}
                    </button>
                </>
            )}
            <section className="flex flex-col gap-3 rounded-2xl border bg-white px-5 py-4">
                <CopyLinkButton className="w-full" onClick={() => void share()}>Copiar indicação</CopyLinkButton>
                <label className="flex flex-col gap-1 text-sm">
                    Link da indicação
                    <input readOnly value={shareUrl} aria-label="Link da indicação" className="w-full rounded-md border px-3 py-2" />
                </label>
            </section>
        </main>
        </PartnerPortalShell>
    );
}

export default function PartnerPortal() {
    const { id = "" } = useParams();
    const venueKey = decodeURIComponent(id);
    const [projection, setProjection] = useState<PortalProjection | null>(null);
    const [denied, setDenied] = useState(false);

    useEffect(() => {
        const contactId = new URLSearchParams(window.location.search).get("parceiro")?.trim() ?? "";
        let cancelled = false;
        const forget = () => {
            if (cancelled) return;
            setProjection(null);
            setDenied(true);
        };
        const onShow = (event: PageTransitionEvent) => {
            if (event.persisted) forget();
        };
        window.addEventListener("pageshow", onShow);
        void (async () => {
            if (!contactId) {
                forget();
                return;
            }
            const opened = await openFixedPartnerPortal(venueKey, contactId);
            if (opened === "disabled" || !opened) {
                forget();
                return;
            }
            if (!cancelled) setProjection(opened);
        })();
        return () => {
            cancelled = true;
            window.removeEventListener("pageshow", onShow);
        };
    }, [venueKey]);

    if (!projection) return <PartnerPortalDenied />;
    return <PartnerPortalView projection={projection} />;
}
