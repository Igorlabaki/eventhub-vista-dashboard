import { useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Bell, CheckCircle2, ChevronRight, MessageSquare, SlidersHorizontal } from "lucide-react";
import { SellerMarketFrame, useSellerMarketScope, type MarketplaceScope } from "@/components/sellers/seller-market-scope";
import { SellerLoadError } from "@/components/sellers/seller-panel-chrome";
import { SellerLoadingBar, SellerNoticeRowsSkeleton } from "@/components/sellers/seller-loading";
import { Button } from "@/components/ui/button";
import type { MarketNoticePage } from "@/lib/seller-marketplace";

const noticeLabel: Record<string, string> = {
  SUBMITTED: "Nova proposta",
  COUNTERED: "Contraproposta recebida",
  ACCEPTED: "Acordo concluído",
  DECLINED: "Proposta recusada",
  WITHDRAWN: "Proposta retirada",
};

type ReadFilter = "" | "read" | "unread";

function loadNotices(scope: MarketplaceScope, signal: AbortSignal, cursor: string | null, read: ReadFilter = "") {
  const query = new URLSearchParams({ limit: "10" });
  if (cursor) query.set("cursor", cursor);
  if (read) query.set("read", read);
  return scope.api<MarketNoticePage>(`${scope.noticesPath}?${query}`, { signal });
}

function useMarkRead(scope: MarketplaceScope) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => scope.api(`${scope.noticesPath}/read`, { method: "POST", body: { ids: [id] } }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: [...scope.key, "application-notices"] }),
        client.invalidateQueries({ queryKey: [...scope.key, "notice-count"] }),
      ]);
    },
  });
}

export function SellerApplicationNotices() {
  const scope = useSellerMarketScope("SELLER");
  const [read, setRead] = useState<ReadFilter>("");
  const notices = useInfiniteQuery({
    queryKey: [...scope.key, "application-notices", read],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => loadNotices(scope, signal, pageParam, read),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    retry: false,
  });
  const markRead = useMarkRead(scope);
  const items = notices.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <SellerMarketFrame side="SELLER" title="Notificações" subtitle="Atualizações sobre suas propostas de comissão">
      <section aria-label="Notificações de propostas" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-white px-5 py-4 shadow-sm">
          {notices.isPending ? (
            <SellerLoadingBar className="h-5 w-28" />
          ) : notices.data ? (
            <p className="text-sm font-medium text-slate-700">
              {items.length} {items.length === 1 ? "notificação" : "notificações"}
              {notices.hasNextPage ? (items.length === 1 ? " exibida" : " exibidas") : ""}
            </p>
          ) : <span />}
          <label className="flex h-10 max-w-full items-center gap-2 rounded-full border bg-white px-3 text-sm">
            <SlidersHorizontal size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="text-muted-foreground">Leitura</span>
            <select className="min-w-0 rounded bg-transparent font-medium" value={read} onChange={(event) => setRead(event.target.value as ReadFilter)}>
              <option value="">Todas</option>
              <option value="unread">Não lidas</option>
              <option value="read">Lidas</option>
            </select>
          </label>
        </div>
        {notices.isPending && <SellerNoticeRowsSkeleton label="Buscando notificações" />}
        {notices.error && <SellerLoadError message={notices.error.message} onRetry={() => void notices.refetch()} />}
        {markRead.error && <SellerLoadError message={markRead.error.message} onRetry={() => markRead.variables && markRead.mutate(markRead.variables)} />}
        {notices.isSuccess && !items.length && <p className="rounded-2xl border bg-white p-5 text-sm text-muted-foreground">Nenhuma notificação neste filtro.</p>}
        {items.length > 0 && (
          <ul className="divide-y rounded-2xl border bg-white px-5 shadow-sm">
            {items.map((item) => {
              const label = noticeLabel[item.kind] ?? "Atualização na proposta";
              const Icon = item.kind === "ACCEPTED" ? CheckCircle2 : item.kind === "COUNTERED" ? MessageSquare : Bell;
              const tone = item.kind === "ACCEPTED" ? "bg-emerald-100 text-emerald-700" : "bg-violet-100 text-violet-700";
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                  <Link className="flex w-full min-w-0 items-center gap-3 rounded-md font-medium text-slate-800 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto sm:flex-1"
                    to={`${scope.inboxUrl}/${encodeURIComponent(item.applicationId)}`}>
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1 break-words text-sm">
                      {label}
                      {!item.read && <span className="mt-0.5 block text-xs text-indigo-700">Não lida</span>}
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                  {!item.read && <Button variant="outline" size="sm" className="ml-auto" disabled={markRead.isPending} onClick={() => markRead.mutate(item.id)}>
                    Marcar como lida<span className="sr-only">: {label}</span>
                  </Button>}
                </li>
              );
            })}
          </ul>
        )}
        {notices.isFetchingNextPage && <SellerNoticeRowsSkeleton label="Buscando mais notificações" count={2} />}
        {notices.hasNextPage && <Button variant="outline" disabled={notices.isFetchingNextPage || markRead.isPending} onClick={() => void notices.fetchNextPage()}>Carregar mais</Button>}
      </section>
    </SellerMarketFrame>
  );
}

export function VenueApplicationNotices({ scope }: { scope: MarketplaceScope }) {
  const [cursor, setCursor] = useState<string | null>(null);
  const notices = useQuery({
    queryKey: [...scope.key, "application-notices", cursor],
    queryFn: ({ signal }) => loadNotices(scope, signal, cursor),
    retry: false,
  });
  const markRead = useMarkRead(scope);
  return (
    <section aria-label="Avisos de propostas" className="rounded-2xl border bg-white p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <Bell size={18} aria-hidden="true" /> Avisos
        {Boolean(notices.data?.unreadCount) && <span className="rounded bg-indigo-50 px-2 text-sm text-indigo-700">{notices.data?.unreadCount} não lidos</span>}
      </h2>
      {notices.isPending && <div className="mt-3"><SellerNoticeRowsSkeleton label="Buscando avisos" count={2} /></div>}
      {notices.error && <SellerLoadError message={notices.error.message} onRetry={() => void notices.refetch()} />}
      {notices.isSuccess && !notices.data.items.length && <p className="mt-3 text-sm text-muted-foreground">Nenhum aviso nesta página.</p>}
      {markRead.error && <p role="alert" className="mt-2 text-sm text-red-800">{markRead.error.message}</p>}
      <ul className="mt-2 divide-y">
        {notices.data?.items.map((item) => (
          <li key={item.id} className="space-y-1 py-2">
            <Link className="font-medium text-indigo-700 hover:underline" to={`${scope.inboxUrl}/${encodeURIComponent(item.applicationId)}`}>{noticeLabel[item.kind] ?? "Atualização na proposta"}</Link>
            {!item.read && <Button variant="ghost" size="sm" className="block" disabled={markRead.isPending} onClick={() => markRead.mutate(item.id)}>Marcar como lido</Button>}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        {cursor && <Button size="sm" variant="outline" onClick={() => setCursor(null)}>Primeira página</Button>}
        {notices.data?.nextCursor && <Button size="sm" variant="outline" onClick={() => setCursor(notices.data.nextCursor)}>Mais avisos</Button>}
      </div>
    </section>
  );
}
