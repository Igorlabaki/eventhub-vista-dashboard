import { useRef, useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, Building2, ChevronRight, SlidersHorizontal } from "lucide-react";
import { SellerMarketFrame, useSellerMarketScope, type MarketplaceScope } from "@/components/sellers/seller-market-scope";
import { SellerLoadError } from "@/components/sellers/seller-panel-chrome";
import { SellerDetailSkeleton, SellerLoadingBar, SellerNoticeRowsSkeleton } from "@/components/sellers/seller-loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { VenueApplicationNotices } from "./SellerApplicationNotices";
import {
  commissionBasisLabel, SellerMarketRequestError, toBasisPoints, type MarketAction, type MarketApplication,
  type MarketPage, type MarketSide, type MarketStatus,
} from "@/lib/seller-marketplace";

const statusLabel: Record<MarketStatus, string> = {
  PENDING_RESPONSE: "Aguardando resposta", COUNTERED: "Contraproposta",
  ACCEPTED: "Aceita", DECLINED: "Recusada", WITHDRAWN: "Retirada",
};
const actionLabel: Record<MarketAction, string> = {
  accept: "Aceitar proposta", decline: "Recusar proposta", counter: "Enviar contraproposta", withdraw: "Retirar proposta",
};
const statusClass: Record<MarketStatus, string> = {
  PENDING_RESPONSE: "bg-amber-100 text-amber-800",
  COUNTERED: "bg-violet-100 text-violet-800",
  ACCEPTED: "bg-emerald-100 text-emerald-800",
  DECLINED: "bg-red-100 text-red-800",
  WITHDRAWN: "bg-slate-100 text-slate-700",
};
const rateLabel = (rate: number) => `${(rate / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const partnerName = (scope: MarketplaceScope, application: MarketApplication) => scope.side === "SELLER" ? application.venueName : application.sellerName;

export function SellerApplications({ side }: { side: MarketSide }) {
  const scope = useSellerMarketScope(side);
  const [status, setStatus] = useState("");
  const applications = useInfiniteQuery({
    queryKey: [...scope.key, "applications", status], initialPageParam: null as string | null, retry: false,
    queryFn: ({ pageParam, signal }) => {
      const query = new URLSearchParams();
      if (status) query.set("status", status);
      if (pageParam) query.set("cursor", pageParam);
      return scope.api<MarketPage<MarketApplication>>(`${scope.applicationsPath}?${query}`, { signal });
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const items = applications.data?.pages.flatMap((page) => page.items) ?? [];
  if (side === "SELLER") {
    return (
      <SellerMarketFrame side={side} title="Solicitações" subtitle="Acompanhe suas propostas de comissão">
        <section aria-label="Propostas" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border bg-white px-5 py-4 shadow-sm">
            {applications.isPending ? (
              <SellerLoadingBar className="h-5 w-28" />
            ) : applications.data ? (
              <p className="text-sm font-medium text-slate-700">
                {items.length} {items.length === 1 ? "solicitação" : "solicitações"}
                {applications.hasNextPage ? (items.length === 1 ? " exibida" : " exibidas") : ""}
              </p>
            ) : <span />}
            <label className="flex h-10 max-w-full items-center gap-2 rounded-full border bg-white px-3 text-sm">
              <SlidersHorizontal size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="text-muted-foreground">Situação</span>
              <select className="min-w-0 rounded bg-transparent font-medium" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">Todas</option>
                {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
          {applications.error && <SellerLoadError message={applications.error.message} onRetry={() => void applications.refetch()} />}
          {applications.isSuccess && items.length === 0 && <p className="rounded-2xl border bg-white p-5 text-sm text-muted-foreground">Nenhuma proposta neste filtro.</p>}
          {(applications.isPending || items.length > 0) && (
            <SellerApplicationTable items={items} inboxUrl={scope.inboxUrl} loading={applications.isPending || applications.isFetchingNextPage} />
          )}
          {applications.hasNextPage && <Button variant="outline" disabled={applications.isFetchingNextPage} onClick={() => void applications.fetchNextPage()}>Carregar mais</Button>}
        </section>
      </SellerMarketFrame>
    );
  }

  return (
    <SellerMarketFrame side={side} title="Solicitações">
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,24rem)]">
        <section aria-label="Propostas" className="space-y-3">
          <label className="inline-flex items-center gap-3 rounded-lg border bg-white p-2 pl-3 text-sm font-medium">Situação
            <select className="rounded p-1" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Todas</option>
              {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {applications.isPending && <SellerNoticeRowsSkeleton label="Buscando propostas" />}
          {applications.error && <SellerLoadError message={applications.error.message} onRetry={() => void applications.refetch()} />}
          {applications.isSuccess && !items.length && <p className="rounded-2xl border bg-white p-4">Nenhuma proposta neste filtro.</p>}
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.applicationId}>
                <Link className="flex items-center justify-between gap-3 rounded-xl border bg-white p-4 hover:border-indigo-400" to={`${scope.inboxUrl}/${encodeURIComponent(item.applicationId)}`}>
                  <div><p className="font-semibold">{partnerName(scope, item)}</p>
                    <p className="text-sm text-muted-foreground">{item.initiatorKind === side ? "Enviada" : "Recebida"} · {statusLabel[item.status]}</p></div>
                  <span className="flex shrink-0 items-center gap-2 font-medium">{item.offers[0] ? rateLabel(item.offers[0].rateBps) : ""}<ChevronRight size={18} aria-hidden="true" /></span>
                </Link>
              </li>
            ))}
          </ul>
          {applications.isFetchingNextPage && <SellerNoticeRowsSkeleton label="Buscando mais propostas" count={2} />}
          {applications.hasNextPage && <Button variant="outline" disabled={applications.isFetchingNextPage} onClick={() => void applications.fetchNextPage()}>Carregar mais</Button>}
        </section>
        <VenueApplicationNotices scope={scope} />
      </div>
    </SellerMarketFrame>
  );
}

function SellerApplicationTable({ items, inboxUrl, loading }: { items: MarketApplication[]; inboxUrl: string; loading: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
      {loading && <span role="status" className="sr-only">{items.length ? "Buscando mais propostas" : "Buscando propostas"}</span>}
      <Table aria-label="Solicitações do vendedor" aria-busy={loading || undefined}>
        <TableHeader className="bg-slate-50">
          <TableRow>
            <TableHead scope="col" className="pl-5">Espaço</TableHead>
            <TableHead scope="col" className="hidden md:table-cell">Tipo</TableHead>
            <TableHead scope="col" className="hidden md:table-cell">Situação</TableHead>
            <TableHead scope="col" className="hidden text-right md:table-cell">Comissão</TableHead>
            <TableHead scope="col" className="w-14"><span className="sr-only">Detalhes</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const direction = item.initiatorKind === "SELLER" ? "Enviada" : "Recebida";
            const currentOffer = item.offers.find((offer) => offer.revision === item.offerRevision);
            const rate = currentOffer ? rateLabel(currentOffer.rateBps) : "—";
            const badge = <Badge variant="outline" className={`border-transparent ${statusClass[item.status]}`}>{statusLabel[item.status]}</Badge>;
            return (
              <TableRow key={item.applicationId}>
                <TableCell className="pl-5">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><Building2 size={19} aria-hidden="true" /></span>
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{item.venueName}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground md:hidden">
                        <span>{direction}</span>{badge}<span>Comissão {rate}</span>
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">{direction}</TableCell>
                <TableCell className="hidden md:table-cell">{badge}</TableCell>
                <TableCell className="hidden text-right font-semibold tabular-nums md:table-cell">{rate}</TableCell>
                <TableCell className="text-right">
                  <Button asChild variant="ghost" size="icon">
                    <Link to={`${inboxUrl}/${encodeURIComponent(item.applicationId)}`} aria-label={`Ver solicitação de ${item.venueName}`}>
                      <ChevronRight size={18} aria-hidden="true" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
          {loading && [0, 1, 2].map((index) => (
            <TableRow key={`pending-${index}`} aria-hidden="true">
              <TableCell className="pl-5">
                <div className="flex items-center gap-3">
                  <SellerLoadingBar className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="space-y-2">
                    <SellerLoadingBar className="h-4 w-24" />
                    <SellerLoadingBar className="h-3 w-28 md:hidden" />
                  </div>
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell"><SellerLoadingBar className="h-4 w-16" /></TableCell>
              <TableCell className="hidden md:table-cell"><SellerLoadingBar className="h-6 w-20 rounded-full" /></TableCell>
              <TableCell className="hidden md:table-cell"><SellerLoadingBar className="ml-auto h-4 w-10" /></TableCell>
              <TableCell><SellerLoadingBar className="ml-auto h-4 w-4 rounded-full" /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ApplicationReply({ scope, application }: { scope: MarketplaceScope; application: MarketApplication }) {
  const client = useQueryClient();
  const [selected, setSelected] = useState<MarketAction | null>(null);
  const [percent, setPercent] = useState("");
  const [reactivate, setReactivate] = useState(false);
  const [inputError, setInputError] = useState("");
  const command = useRef<{ payload: string; key: string }>();
  const action = selected && application.actions.includes(selected) ? selected : null;
  const requiresReactivation = scope.side === "VENUE" && application.reactivation && (action === "accept" || action === "counter");
  const send = useMutation({
    mutationFn: (input: { action: MarketAction; body: object }) => {
      const payload = JSON.stringify(input);
      if (command.current?.payload !== payload) command.current = { payload, key: crypto.randomUUID() };
      return scope.api(`${scope.applicationsPath}/${encodeURIComponent(application.applicationId)}/${input.action}`, { method: "POST", body: input.body, key: command.current.key });
    },
    onSuccess: async () => {
      setSelected(null);
      setInputError("");
      await client.invalidateQueries({ queryKey: scope.key });
    },
  });

  function confirm(event: FormEvent) {
    event.preventDefault();
    if (!action || send.isPending) return;
    const rateBps = action === "counter" ? toBasisPoints(percent) : undefined;
    if (rateBps === null) return setInputError("Digite uma taxa entre 0% e 100%.");
    if (requiresReactivation && !reactivate) return setInputError("Confirme a reativação do vínculo.");
    setInputError("");
    send.mutate({ action, body: {
      expectedVersion: application.version, offerRevision: application.offerRevision, rateBps,
      ...(requiresReactivation && reactivate ? { reactivation: application.reactivation } : {}),
    } });
  }

  if (!scope.canManage || !application.actions.length) return null;
  return (
    <section className="space-y-3 rounded-2xl border bg-white p-5">
      <h2 className="font-semibold">Responder à proposta</h2>
      {send.error && <div role="alert" className="space-y-2 text-sm text-red-800">
        <p>{send.error.message}</p>
        {send.error instanceof SellerMarketRequestError && send.error.status === 409 && <Button type="button" variant="outline" size="sm"
          onClick={() => { send.reset(); setSelected(null); void client.invalidateQueries({ queryKey: [...scope.key, "application", application.applicationId] }); }}>Rever termos vigentes</Button>}
      </div>}
      <div className="flex flex-wrap gap-2">
        {application.actions.map((option) => <Button key={option} type="button" disabled={send.isPending} variant={action === option ? "default" : "outline"}
          onClick={() => { setSelected(option); setInputError(""); setReactivate(false); send.reset(); }}>{actionLabel[option]}</Button>)}
      </div>
      {action && <form onSubmit={confirm} className="space-y-3 border-t pt-3">
        {action === "counter" && <label className="block max-w-xs space-y-1 text-sm font-medium">Nova comissão (%)
          <Input required value={percent} onChange={(event) => setPercent(event.target.value)} inputMode="decimal" disabled={send.isPending} /></label>}
        {requiresReactivation && <label className="flex gap-2 text-sm"><input type="checkbox" checked={reactivate} onChange={(event) => setReactivate(event.target.checked)} /> Autorizo reativar a ficha do vendedor no aceite.</label>}
        {inputError && <p role="alert" className="text-sm text-red-800">{inputError}</p>}
        <Button type="submit" disabled={send.isPending}>{send.isPending ? "Confirmando…" : `Confirmar: ${actionLabel[action].toLowerCase()}`}</Button>
      </form>}
    </section>
  );
}

export function SellerApplicationDetail({ side }: { side: MarketSide }) {
  const scope = useSellerMarketScope(side);
  const { applicationId = "" } = useParams();
  const { state } = useLocation();
  const query = useQuery({
    queryKey: [...scope.key, "application", applicationId],
    queryFn: ({ signal }) => scope.api<MarketApplication>(`${scope.applicationsPath}/${encodeURIComponent(applicationId)}`, { signal }),
    retry: false,
  });
  const application = query.data;
  const current = application?.offers.find((offer) => offer.revision === application.offerRevision);
  return (
    <SellerMarketFrame side={side} title="Proposta de comissão">
      <div className="mx-auto max-w-3xl space-y-4">
        <Button asChild variant="ghost"><Link to={scope.inboxUrl}><ArrowLeft className="mr-2 h-4 w-4" /> Voltar para Solicitações</Link></Button>
        {state?.openApplication && <p role="status" className="rounded-lg bg-indigo-50 p-3">Já existe uma negociação aberta entre vocês. Confira os termos vigentes abaixo.</p>}
        {query.isPending && <SellerDetailSkeleton />}
        {query.error && <SellerLoadError message={query.error.message} onRetry={() => void query.refetch()} />}
        {application && <>
          <section className="space-y-2 rounded-2xl border bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">{partnerName(scope, application)}</h2>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700">{statusLabel[application.status]}</span>
            </div>
            {current && <p className="text-lg font-semibold">Comissão vigente de {rateLabel(current.rateBps)}</p>}
            <p className="text-sm text-muted-foreground">{commissionBasisLabel}</p>
            {application.awaitingActorKind && <p className="text-sm">Aguardando resposta {application.awaitingActorKind === "VENUE" ? "do espaço" : "do vendedor"}.</p>}
            {application.status === "ACCEPTED" && side === "SELLER" && <Button asChild><Link to={`/vendedor/${encodeURIComponent(application.venueId)}`}>Abrir espaço</Link></Button>}
          </section>
          <ApplicationReply key={`${application.applicationId}:${application.version}`} scope={scope} application={application} />
          <section className="rounded-2xl border bg-white p-5">
            <h2 className="mb-2 font-semibold">Histórico das ofertas</h2>
            <ol className="divide-y">
              {application.offers.map((offer) => <li className="flex justify-between gap-3 py-2 text-sm" key={offer.revision}>
                <span>{offer.revision === 1 ? "Proposta inicial" : "Contraproposta"} · {offer.actorKind === "VENUE" ? "Espaço" : "Vendedor"}</span>
                <strong>{rateLabel(offer.rateBps)}</strong>
              </li>)}
            </ol>
          </section>
        </>}
      </div>
    </SellerMarketFrame>
  );
}
