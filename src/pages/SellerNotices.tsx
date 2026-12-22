import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Search } from "lucide-react";
import { NotificationListSummaryCards } from "@/components/notification/notification-list-summary";
import { ProposalListPager } from "@/components/proposal/ProposalListPager";
import { SellerMarketplaceLayout } from "@/components/sellers/SellerMarketplaceLayout";
import { SellerLoadError, SellerNoticesSkeleton, sellerMoney, sellerPercent } from "@/components/sellers/seller-panel-chrome";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useListFilterState } from "@/hooks/useListFilterState";
import { settleCommittedText } from "@/lib/list-filter-text";
import { sellerLoginTarget } from "@/lib/seller-marketplace";
import {
  clearSellerSession, defaultSellerNoticeQuery, loadSellerNoticeProposal, loadSellerNotices,
  sellerNoticeKey, sellerNoticeScope, sellerSpaceAccess, updateSellerNoticesRead,
  type SellerNoticePage, type SellerNoticeQuery, type SellerNoticeReadAction,
} from "@/lib/seller-session";
import type { PortalItem } from "@/services/partner-portal.service";

const noticeDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const typeOptions = { all: "Todos", proposal: "Orçamento", commission: "Comissão", incentive: "Incentivo", access: "Acesso" };
const readOptions = { all: "Todas", unread: "Não lidas", read: "Lidas" };
const commissionStatus: Record<PortalItem["status"], string> = {
  OPEN: "Em aberto", DUE: "A receber", ZERO: "Sem valor", PAID: "Recebido", VOID: "Anulado", REVIEW: "Em revisão",
};

export function SellerNoticesView({ page, venueId, onMark, onProposal, onClear, busy = false }: {
  page: SellerNoticePage;
  venueId: string;
  onMark: (id: string) => void;
  onProposal: (id: string, trigger: HTMLButtonElement) => void;
  onClear: () => void;
  busy?: boolean;
}) {
  if (!page.items.length) {
    return (
      <div className="space-y-2 rounded-2xl border bg-white p-5 text-sm">
        <p>{page.summary.total ? "Nenhuma notificação para os filtros selecionados" : "Nenhuma notificação ainda"}</p>
        {page.summary.total > 0 && <Button type="button" variant="outline" size="sm" onClick={onClear}>Limpar filtros</Button>}
      </div>
    );
  }
  return (
    <ul className="grid gap-3">
      {page.items.map((item) => {
        const type = item.kind === "REFERRAL" ? "proposal" : item.kind === "ACCESS_DISABLED" ? "access" : item.kind === "INCENTIVE_OFFER" ? "incentive" : "commission";
        return (
          <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-4">
            <span className="rounded-full bg-violet-100 p-2 text-violet-700"><Bell size={18} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{item.text}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>{typeOptions[type]}</span>
                <time dateTime={item.createdAt}>{noticeDate.format(new Date(item.createdAt))}</time>
                {!item.read && <span className="rounded-full bg-violet-100 px-2 text-xs font-medium text-violet-800">Não lida</span>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {item.kind === "INCENTIVE_OFFER" && <Button variant="outline" size="sm" asChild><Link to={`/vendedor/${venueId}`}>Ver oferta</Link></Button>}
              {item.reference && <Button type="button" variant="outline" size="sm" onClick={(event) => onProposal(item.id, event.currentTarget)}>Ver orçamento</Button>}
              {!item.read && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => onMark(item.id)}>Marcar como lida</Button>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SellerNoticeProposal({ proposal }: { proposal: PortalItem }) {
  return (
    <dl className="grid grid-cols-2 gap-4 text-sm">
      <div><dt className="text-muted-foreground">Referência</dt><dd className="break-all font-medium">{proposal.ref}</dd></div>
      <div><dt className="text-muted-foreground">Evento</dt><dd className="font-medium">{proposal.event}</dd></div>
      <div><dt className="text-muted-foreground">Data do evento</dt><dd className="font-medium">{proposal.date.split("-").reverse().join("/")}</dd></div>
      <div><dt className="text-muted-foreground">Taxa histórica</dt><dd className="font-medium">{sellerPercent(proposal.rateBps)}</dd></div>
      <div><dt className="text-muted-foreground">Comissão</dt><dd className="font-medium">{sellerMoney(proposal.amount)}</dd></div>
      <div><dt className="text-muted-foreground">Situação da comissão</dt><dd className="font-medium">{commissionStatus[proposal.status]}</dd></div>
    </dl>
  );
}

const initialFilter = { type: defaultSellerNoticeQuery.type, read: defaultSellerNoticeQuery.read, page: 1, searchInput: "", searchTerm: "" };

export default function SellerNotices() {
  const navigate = useNavigate();
  const location = useLocation();
  const { venueId = "" } = useParams<{ venueId: string }>();
  const client = useQueryClient();
  const access = sellerSpaceAccess(venueId);
  const key = sellerNoticeKey(access);
  const [filter, setFilter] = useListFilterState(`avisos-vendedor-${sellerNoticeScope(access)}`, initialFilter);
  const { searchInput, searchTerm, read, type, page } = filter;
  const [noticeId, setNoticeId] = useState<string | null>(null);
  const proposalTrigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => setFilter((current) => settleCommittedText(current, searchInput)), 300);
    return () => clearTimeout(handle);
  }, [searchInput, setFilter]);

  useEffect(() => setNoticeId(null), [venueId]);

  const query = { q: searchTerm, read, type, page };
  const list = useQuery({
    queryKey: [...key, query],
    enabled: Boolean(access),
    retry: false,
    queryFn: () => access ? loadSellerNotices(access, query) : null,
  });
  const proposal = useQuery({
    queryKey: [...key, "proposal", noticeId],
    enabled: Boolean(access && noticeId),
    retry: false,
    queryFn: async () => {
      const result = access && noticeId && await loadSellerNoticeProposal(access, noticeId);
      if (result === "error") throw new Error("Não foi possível carregar o orçamento.");
      return result || null;
    },
  });
  const mark = useMutation({
    mutationFn: async (body: SellerNoticeReadAction) => access && updateSellerNoticesRead(access, body),
    onSuccess: async (result) => {
      if (result !== "denied" && result !== "space-denied") await client.invalidateQueries({ queryKey: key });
    },
  });
  const denied = !access || [list.data, proposal.data, mark.data].includes("denied");
  const spaceDenied = [list.data, proposal.data, mark.data].includes("space-denied");

  useEffect(() => {
    if (spaceDenied) navigate("/vendedor", { replace: true, state: { unavailableSpace: true } });
    else if (denied) {
      clearSellerSession();
      navigate(sellerLoginTarget(location.pathname + location.search), { replace: true });
    }
  }, [denied, location.pathname, location.search, navigate, spaceDenied]);

  const result = typeof list.data === "object" ? list.data : null;
  const totalPages = result?.totalPages;
  useEffect(() => {
    if (totalPages !== undefined && page > totalPages) setFilter((current) => ({ ...current, page: totalPages }));
  }, [page, setFilter, totalPages]);

  const detail = typeof proposal.data === "object" ? proposal.data?.proposal : null;
  const loading = list.isPending || (totalPages !== undefined && page > totalPages);

  return (
    <SellerMarketplaceLayout title="Notificações" subtitle="Avisos das suas indicações">
      <div className="space-y-4" aria-busy={loading}>
        {result && <NotificationListSummaryCards summary={result.summary} />}
        <div className="flex flex-wrap items-center gap-3 rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
          <div className="relative min-w-48 flex-1">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Buscar notificação" placeholder="Buscar notificação..." value={searchInput} maxLength={80}
              onChange={(event) => setFilter((current) => ({ ...current, searchInput: event.target.value }))}
              className="h-10 rounded-full bg-white pl-9" />
          </div>
          <label className="flex h-10 items-center gap-2 rounded-full border px-3 text-sm">
            Tipo
            <select className="bg-transparent" value={type}
              onChange={(event) => setFilter((current) => ({ ...current, type: event.target.value as SellerNoticeQuery["type"], page: 1 }))}>
              {Object.entries(typeOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="flex h-10 items-center gap-2 rounded-full border px-3 text-sm">
            Leitura
            <select className="bg-transparent" value={read}
              onChange={(event) => setFilter((current) => ({ ...current, read: event.target.value as SellerNoticeQuery["read"], page: 1 }))}>
              {Object.entries(readOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <Button type="button" variant="outline" className="rounded-full" aria-describedby="seller-notices-mark-all-help"
            disabled={!result?.summary.unread || mark.isPending} onClick={() => mark.mutate({ all: true })}>
            Marcar todas como lidas
          </Button>
          <span id="seller-notices-mark-all-help" className="sr-only">Afeta todas as notificações não lidas deste espaço, inclusive fora dos filtros atuais.</span>
        </div>
        {list.isError && <SellerLoadError message="Não foi possível carregar as notificações." onRetry={() => void list.refetch()} />}
        {mark.isError && <SellerLoadError message="Não foi possível marcar como lida." onRetry={() => mark.variables && mark.mutate(mark.variables)} />}
        {loading ? <SellerNoticesSkeleton /> : result && (
          <>
            <p className="text-sm text-muted-foreground" role="status">{result.total} {result.total === 1 ? "notificação" : "notificações"}</p>
            <SellerNoticesView page={result} venueId={venueId} busy={mark.isPending} onMark={(id) => mark.mutate({ ids: [id] })}
              onProposal={(id, trigger) => { proposalTrigger.current = trigger; setNoticeId(id); }} onClear={() => setFilter(initialFilter)} />
            <ProposalListPager page={page} totalPages={result.totalPages} onPageChange={(next) => setFilter((current) => ({ ...current, page: next }))} />
          </>
        )}
      </div>
      <Dialog open={Boolean(noticeId)} onOpenChange={(open) => { if (!open) setNoticeId(null); }}>
        <DialogContent onCloseAutoFocus={(event) => { event.preventDefault(); proposalTrigger.current?.focus(); }}>
          <DialogHeader>
            <DialogTitle>Orçamento por indicação</DialogTitle>
            <DialogDescription>Dados disponíveis para o vendedor</DialogDescription>
          </DialogHeader>
          {proposal.isPending ? <ContentSkeleton label="Carregando orçamento…" blocks={["h-6 w-3/5","h-4 w-1/2","h-16","h-12"]} /> : detail ? <SellerNoticeProposal proposal={detail} /> : (
            proposal.isError ? <SellerLoadError message="Não foi possível carregar o orçamento." onRetry={() => void proposal.refetch()} /> : <p>Orçamento indisponível.</p>
          )}
        </DialogContent>
      </Dialog>
    </SellerMarketplaceLayout>
  );
}
