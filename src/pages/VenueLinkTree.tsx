import { notifyError } from "@/lib/user-feedback";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, CircleCheck, CircleDashed, GripVertical, Link2, Loader2, Search } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorPage } from "@/components/ErrorPage";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { LinkTreeShareActions, VenueLinkShareActions } from "@/components/venue/LinkTreeShareActions";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useListFilterState } from "@/hooks/useListFilterState";
import { handleBackendError } from "@/lib/error-handler";
import { VENUE_LINK_LABEL, venueMapHref, type VenueLinkKind } from "@/lib/venue-link";
import { saoPauloMonthKey } from "@/lib/public-surface";
import { venueService, type PublicVenueLinks, type VenueLinkStats } from "@/services/venue.service";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { Permissions } from "@/types/permissions";

export const INTERNAL_LINK_TREE_KINDS = ["PRESENTATION", "BUDGET_FORM", "RULES"] as const;

export const LINK_TREE_TOP = "TOUR_VIDEO";
export const LINK_TREE_BOTTOM = "GOOGLE_MAPS";

export function linkTreePlaceFixed(kind: string) {
    return kind === LINK_TREE_TOP || kind === LINK_TREE_BOTTOM;
}

export { LinkTreeQr } from "@/components/venue/LinkTreeShareActions";

export type PanelLink = {
    kind: string;
    label: string;
    visible: boolean;
    created: boolean;
    href: string | null;
};

export function pinPanelLinks(rows: PanelLink[]): PanelLink[] {
    const top = rows.find((row) => row.kind === LINK_TREE_TOP);
    const bottom = rows.find((row) => row.kind === LINK_TREE_BOTTOM);
    const middle = rows.filter((row) => !linkTreePlaceFixed(row.kind));
    return [...(top ? [top] : []), ...middle, ...(bottom ? [bottom] : [])];
}

export function panelLinksFromHouse(house: Pick<PublicVenueLinks, "links" | "usedKinds" | "linkHrefs" | "tourVideoUrl" | "mapQuery">): PanelLink[] {
    const publicLinks = new Map(house.links.map((link) => [link.kind, link]));
    const mapQuery = house.mapQuery?.trim();
    const tourVideoUrl = house.tourVideoUrl?.trim();
    const placeHrefs = new Map([
        [LINK_TREE_TOP, tourVideoUrl],
        [LINK_TREE_BOTTOM, venueMapHref(mapQuery)],
    ]);
    const known = house.usedKinds ?? house.links.map((link) => link.kind);
    const created = new Set(known);
    const kinds = [...known];
    for (const kind of INTERNAL_LINK_TREE_KINDS) {
        if (!kinds.includes(kind)) kinds.push(kind);
    }
    if (tourVideoUrl && !kinds.includes(LINK_TREE_TOP)) kinds.unshift(LINK_TREE_TOP);
    if (mapQuery && !kinds.includes(LINK_TREE_BOTTOM)) kinds.push(LINK_TREE_BOTTOM);
    const seen = new Set<string>();
    const rows: PanelLink[] = [];
    for (const kind of kinds) {
        if (seen.has(kind)) continue;
        seen.add(kind);
        const publicLink = publicLinks.get(kind);
        const onPage = Boolean(publicLink) || (!created.has(kind) && linkTreePlaceFixed(kind));
        rows.push({
            kind,
            label: publicLink?.label ?? VENUE_LINK_LABEL[kind as VenueLinkKind] ?? kind,
            visible: onPage,
            created: created.has(kind),
            href: publicLink?.href?.trim() || house.linkHrefs?.[kind]?.trim() || placeHrefs.get(kind) || null,
        });
    }
    return pinPanelLinks(rows);
}

export function linkTreeSave(row: Pick<PanelLink, "kind" | "created">, visible: boolean) {
    if (!row.created) return { create: { kind: row.kind, url: null, visible } };
    return { visible: { kind: row.kind, visible } };
}

export type LinkTreeVisibility = "" | "on" | "off";

export function linkTreeCanDrag(canEdit: boolean, query: string, visibility: LinkTreeVisibility) {
    return canEdit && query.trim().length === 0 && visibility === "";
}

export function applyPanelOrder(rows: PanelLink[], fromKind: string, toKind: string) {
    if (fromKind === toKind || linkTreePlaceFixed(fromKind)) return { rows, kinds: null as string[] | null };
    const from = rows.findIndex((row) => row.kind === fromKind);
    const to = rows.findIndex((row) => row.kind === toKind);
    if (from < 0 || to < 0) return { rows, kinds: null };
    const next = rows.slice();
    const [item] = next.splice(from, 1);
    next.splice(next.findIndex((row) => row.kind === toKind), 0, item!);
    const pinned = pinPanelLinks(next);
    const kinds = pinned.filter((row) => row.created).map((row) => row.kind);
    const before = rows.filter((row) => row.created).map((row) => row.kind);
    if (kinds.length === before.length && kinds.every((kind, index) => kind === before[index])) {
        return { rows, kinds: null };
    }
    return { rows: pinned, kinds };
}

export function shownPanelLinks(rows: PanelLink[], query: string, visibility: LinkTreeVisibility = "") {
    const term = query.trim().toLowerCase();
    return rows.filter((row) => {
        if (term && !row.label.toLowerCase().includes(term)) return false;
        if (visibility === "on") return row.visible;
        if (visibility === "off") return !row.visible;
        return true;
    });
}

export function applyVenueLinkVisible(rows: PanelLink[], kind: string, visible: boolean) {
    const current = rows.find((row) => row.kind === kind);
    if (!current || current.visible === visible) return { rows, body: null };
    return {
        rows: rows.map((row) => (row.kind === kind ? { ...row, visible } : row)),
        body: { kind, visible },
    };
}

export function queueVenueLinkVisible(
    pending: Map<string, boolean>,
    rows: PanelLink[],
    kind: string,
    canEdit: boolean,
) {
    if (!canEdit) return { rows, body: null };
    const current = rows.find((row) => row.kind === kind);
    if (!current) return { rows, body: null };
    const desired = !current.visible;
    if (pending.get(kind) === desired) return { rows, body: null };
    const next = applyVenueLinkVisible(rows, kind, desired);
    if (!next.body) return { rows, body: null };
    pending.set(kind, desired);
    return next;
}

type SaveState = "idle" | "saving" | "saved";
type StatsState = "loading" | "ready" | "error";

export function formatFormRate(rate: number | null) {
    if (rate === null) return "";
    return new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rate);
}

export function formatDataSince(day: string | null) {
    if (!day) return "";
    const [, month, date] = day.split("-");
    if (!month || !date) return "";
    return `Dados desde ${date}/${month}`;
}

export function linkMetricText(kind: string, stats: VenueLinkStats) {
    const clicks = stats.clicksByKind[kind] ?? 0;
    if (kind !== "BUDGET_FORM") return `${clicks} cliques`;
    return `${clicks} cliques · ${stats.formOpens} aberturas do formulário · ${stats.proposalsCreated} orçamentos feitos`;
}

function MonthKpi({ label, value, detail }: { label: string; value: string | null; detail?: string }) {
    return (
        <div className="rounded-2xl border bg-white px-5 py-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            {value === null ? (
                <p className="mt-2 h-8 animate-pulse rounded-md bg-gray-100" aria-label={`Carregando ${label}`} />
            ) : (
                <p className="mt-1 min-h-8 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
            )}
            {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
        </div>
    );
}

export function VenueLinkTreeView({
    rows,
    query,
    onQuery,
    visibility: controlledVisibility,
    onVisibility,
    canEdit,
    onToggle,
    onReorder,
    saveState,
    venueName = "",
    stats = null,
    statsState = "ready",
}: {
    rows: PanelLink[];
    query: string;
    onQuery: (value: string) => void;
    visibility?: LinkTreeVisibility;
    onVisibility?: (value: LinkTreeVisibility) => void;
    canEdit: boolean;
    onToggle: (kind: string) => void;
    onReorder?: (rows: PanelLink[]) => void;
    saveState: SaveState;
    venueName?: string;
    stats?: VenueLinkStats | null;
    statsState?: StatsState;
}) {
    const [localVisibility, setLocalVisibility] = useState<LinkTreeVisibility>("");
    const visibility = onVisibility ? (controlledVisibility ?? "") : localVisibility;
    const changeVisibility = onVisibility ?? setLocalVisibility;
    const canDrag = linkTreeCanDrag(canEdit, query, visibility);
    const dragging = useRef<string | null>(null);
    const dragMoved = useRef(false);
    const shown = shownPanelLinks(rows, query, visibility);
    const onTree = rows.filter((row) => row.visible).length;
    const cards = [
        { label: "Links", value: rows.length, icon: Link2, iconClass: "bg-violet-100 text-violet-600" },
        { label: "No link tree", value: onTree, icon: CircleCheck, iconClass: "bg-emerald-100 text-emerald-600" },
        { label: "Fora", value: Math.max(rows.length - onTree, 0), icon: CircleDashed, iconClass: "bg-gray-100 text-gray-500" },
    ];

    return (
        <div>
            <div className="mb-6 rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative min-w-0 flex-1">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={query}
                            onChange={(event) => onQuery(event.target.value)}
                            placeholder="Buscar links..."
                            aria-label="Buscar links"
                            className="h-10 rounded-full bg-white pl-9"
                        />
                    </div>
                    <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
                        Visibilidade
                        <select
                            aria-label="Visibilidade"
                            className="bg-transparent pr-1 outline-none"
                            value={visibility}
                            onChange={(event) => changeVisibility(event.target.value as LinkTreeVisibility)}
                        >
                            <option value="">Todas</option>
                            <option value="on">No link tree</option>
                            <option value="off">Fora</option>
                        </select>
                    </label>
                    <LinkTreeShareActions venueName={venueName} />
                </div>
            </div>

            {statsState !== "ready" || stats ? (
                <section aria-label="Métricas do mês" className="mb-4">
                    {statsState === "error" ? (
                        <p className="text-sm text-muted-foreground">As métricas do mês não carregaram.</p>
                    ) : (
                        <>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                <MonthKpi label="Aberturas" value={statsState === "ready" && stats ? String(stats.linksOpens) : null} />
                                <MonthKpi label="Pessoas" value={statsState === "ready" && stats ? String(stats.linksPeople) : null} />
                                <MonthKpi label="Orçamentos pelo site" value={statsState === "ready" && stats ? String(stats.proposalsCreated) : null} />
                                <MonthKpi
                                    label="Taxa do formulário"
                                    value={statsState === "ready" && stats ? formatFormRate(stats.formRate) : null}
                                    detail={statsState === "ready" && stats && stats.formRate !== null
                                        ? `${stats.proposalsCreated} envios em ${stats.formOpens} aberturas do formulário`
                                        : undefined}
                                />
                            </div>
                            {statsState === "ready" && stats && formatDataSince(stats.dataSince) ? (
                                <p className="mt-2 text-sm text-muted-foreground">{formatDataSince(stats.dataSince)}</p>
                            ) : null}
                        </>
                    )}
                </section>
            ) : null}

            <div className="grid gap-4 md:grid-cols-3">
                {cards.map((card) => (
                    <div key={card.label} className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
                        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconClass}`}>
                            <card.icon className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground">{card.label}</p>
                            <p className="text-2xl font-semibold tracking-tight tabular-nums">{card.value}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="mb-2 mt-4 flex items-center justify-between text-sm text-muted-foreground">
                <span>{shown.length} links</span>
                {saveState === "saving" && (
                    <span className="flex items-center gap-1" aria-live="polite">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Salvando...
                    </span>
                )}
                {saveState === "saved" && (
                    <span className="flex items-center gap-1 text-emerald-600" aria-live="polite">
                        <Check className="h-4 w-4" />
                        Salvo
                    </span>
                )}
            </div>

            {shown.length === 0 ? (
                <p className="rounded-lg border border-dashed border-gray-300 bg-gray-50 py-10 text-center text-gray-500">
                    {query.trim() || visibility ? "Nenhum link encontrado" : "Nenhum link cadastrado"}
                </p>
            ) : (
                <Table className="rounded-md bg-white shadow-lg">
                    <TableHeader>
                        <TableRow>
                            {canDrag ? (
                                <TableHead className="w-12">
                                    <span className="sr-only">Ordem</span>
                                </TableHead>
                            ) : null}
                            <TableHead className="w-12">
                                <span className="sr-only">No link tree</span>
                            </TableHead>
                            <TableHead>Nome</TableHead>
                            <TableHead className="w-0 px-2 sm:px-4">Ações</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {shown.map((row) => {
                            const canDragRow = canDrag && !linkTreePlaceFixed(row.kind);
                            return (
                            <TableRow
                                key={row.kind}
                                isSelectable={canEdit}
                                draggable={canDragRow ? true : undefined}
                                data-visible={row.visible ? "on" : "off"}
                                onDragStart={(event) => {
                                    if (!canDragRow) return;
                                    dragMoved.current = true;
                                    dragging.current = row.kind;
                                    event.dataTransfer.setData("text/plain", row.kind);
                                    event.dataTransfer.effectAllowed = "move";
                                }}
                                onDragOver={(event) => {
                                    if (canDrag) event.preventDefault();
                                }}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    const from = event.dataTransfer.getData("text/plain") || dragging.current;
                                    dragging.current = null;
                                    if (!from || !onReorder) return;
                                    const next = applyPanelOrder(rows, from, row.kind);
                                    if (next.kinds) onReorder(next.rows);
                                }}
                                onClick={() => {
                                    if (dragMoved.current) {
                                        dragMoved.current = false;
                                        return;
                                    }
                                    if (canEdit) onToggle(row.kind);
                                }}
                                className={cn(
                                    "border-l-4",
                                    row.visible
                                        ? "border-l-emerald-500 bg-emerald-50 hover:bg-emerald-100"
                                        : "border-l-transparent hover:bg-gray-50",
                                )}
                            >
                                {canDrag ? (
                                    <TableCell className="w-12">
                                        {canDragRow ? (
                                            <span aria-label={`Arrastar ${row.label}`} className="text-muted-foreground">
                                                <GripVertical className="h-4 w-4" aria-hidden="true" />
                                            </span>
                                        ) : null}
                                    </TableCell>
                                ) : null}
                                <TableCell className="w-12">
                                    <Checkbox
                                        checked={row.visible}
                                        disabled={!canEdit}
                                        aria-label={row.visible ? `Tirar ${row.label} do link tree` : `Mostrar ${row.label} no link tree`}
                                        onClick={(event) => event.stopPropagation()}
                                        onCheckedChange={() => {
                                            if (canEdit) onToggle(row.kind);
                                        }}
                                        className="border-emerald-600 data-[state=checked]:bg-emerald-600 data-[state=checked]:text-white"
                                    />
                                </TableCell>
                                <TableCell className="font-medium text-gray-900">
                                    <span>{row.label}</span>
                                    {statsState === "ready" && stats ? (
                                        <span className="mt-1 block text-sm font-normal text-muted-foreground">{linkMetricText(row.kind, stats)}</span>
                                    ) : null}
                                </TableCell>
                                <TableCell className="px-2 sm:px-4">
                                    {row.href ? <VenueLinkShareActions url={row.href} label={row.label} /> : null}
                                </TableCell>
                            </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            )}
        </div>
    );
}

export default function VenueLinkTree() {
    const { id } = useParams();
    const { toast } = useToast();
    const { currentUserVenuePermission } = useUserVenuePermissionStore();
    const canEdit = currentUserVenuePermission?.permissions?.includes(Permissions.EDIT_VENUE_SITE) ?? false;
    const [rows, setRows] = useState<PanelLink[] | null>(null);
    const [venueName, setVenueName] = useState("");
    const [filter, setFilter] = useListFilterState("link-tree", { query: "", visibility: "" as LinkTreeVisibility });
    const { query, visibility } = filter;
    const [failed, setFailed] = useState(false);
    const [saveState, setSaveState] = useState<SaveState>("idle");
    const [stats, setStats] = useState<VenueLinkStats | null>(null);
    const [statsState, setStatsState] = useState<StatsState>("loading");
    const pending = useRef(new Map<string, boolean>());

    useEffect(() => {
        if (!id) return;
        let active = true;
        setRows(null);
        setFailed(false);
        setSaveState("idle");
        venueService
            .getVenueLinks(id)
            .then((data) => {
                if (!active) return;
                setVenueName(data.name);
                setRows(panelLinksFromHouse(data));
            })
            .catch(() => {
                if (active) setFailed(true);
            });
        return () => {
            active = false;
            pending.current = new Map();
        };
    }, [id]);

    useEffect(() => {
        if (!id) return;
        let active = true;
        setStats(null);
        setStatsState("loading");
        venueService.getVenueLinkStats(id, saoPauloMonthKey(new Date())).then(
            (data) => {
                if (!active) return;
                setStats(data);
                setStatsState("ready");
            },
            () => {
                if (!active) return;
                setStats(null);
                setStatsState("error");
            },
        );
        return () => {
            active = false;
        };
    }, [id]);

    const onReorder = (nextRows: PanelLink[]) => {
        if (!id || !rows || saveState === "saving") return;
        const changes = pending.current;
        const kinds = nextRows.filter((row) => row.created).map((row) => row.kind);
        const previous = rows;
        setRows(nextRows);
        setSaveState("saving");
        void venueService.orderVenueLinks(id, kinds).then(
            () => {
                if (pending.current === changes) setSaveState("saved");
            },
            (error) => {
                if (pending.current !== changes) return;
                setRows(previous);
                setSaveState("idle");
                notifyError(error, { fallback: "Não foi possível salvar a ordem." });
            },
        );
    };

    const onToggle = (kind: string) => {
        if (!id || !rows) return;
        const changes = pending.current;
        const next = queueVenueLinkVisible(changes, rows, kind, canEdit);
        if (!next.body) return;
        const previous = rows;
        const body = next.body;
        const row = previous.find((item) => item.kind === kind);
        const save = row ? linkTreeSave(row, body.visible) : { visible: body };
        setRows(next.rows.map((item) => (item.kind === kind && "create" in save ? { ...item, created: true } : item)));
        setSaveState("saving");
        const request = "create" in save
            ? venueService.createVenueLink(id, save.create)
            : venueService.setVenueLinkVisible(id, save.visible);
        void request.then(
            (data) => {
                if (pending.current !== changes) return;
                const href = data && (data.linkHrefs?.[kind] ?? data.links.find((link) => link.kind === kind)?.href);
                if (href) {
                    setRows((current) => current?.map((item) => (item.kind === kind ? { ...item, href } : item)) ?? null);
                }
                changes.delete(kind);
                setSaveState("saved");
            },
            (error) => {
                if (pending.current !== changes) return;
                changes.delete(kind);
                setRows(previous);
                setSaveState("idle");
                notifyError(error, { fallback: "Não foi possível salvar o link." });
            },
        );
    };

    if (failed) return <ErrorPage announce actionLabel="Tentar novamente" onAction={() => window.location.reload()} />;

    return (
        <DashboardLayout title="Link tree" subtitle="Escolha o que aparece na página pública">
            {rows ? (
                <VenueLinkTreeView
                    rows={rows}
                    query={query}
                    onQuery={(query) => setFilter((current) => ({ ...current, query }))}
                    visibility={visibility}
                    onVisibility={(visibility) => setFilter((current) => ({ ...current, visibility }))}
                    canEdit={canEdit}
                    onToggle={onToggle}
                    onReorder={onReorder}
                    saveState={saveState}
                    venueName={venueName}
                    stats={stats}
                    statsState={statsState}
                />
            ) : (
                <div role="status" aria-busy="true" className="space-y-3">
                    <span className="sr-only">Carregando links...</span>
                    {Array.from({ length: 4 }, (_, index) => (
                        <Skeleton key={index} className="h-14 motion-reduce:animate-none" />
                    ))}
                </div>
            )}
        </DashboardLayout>
    );
}
