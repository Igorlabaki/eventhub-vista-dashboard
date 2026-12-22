import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { useRef, useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, MapPin, Search, Users } from "lucide-react";
import { SellerMarketFrame, useSellerMarketScope, type MarketplaceScope } from "@/components/sellers/seller-market-scope";
import { SellerLoadError } from "@/components/sellers/seller-panel-chrome";
import { SellerCardGridSkeleton, SellerDetailSkeleton } from "@/components/sellers/seller-loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import SellerVenueDiscovery from "./SellerVenueDiscovery";
import {
  commissionBasisLabel, SellerMarketRequestError, toBasisPoints,
  type MarketApplication, type MarketPage, type MarketProfile, type MarketReactivation, type MarketSide, type ProfileMetrics,
} from "@/lib/seller-marketplace";

const counts = new Intl.NumberFormat("pt-BR");
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });

function profileName(profile: MarketProfile) {
  return profile.name || profile.displayName || "Vendedor";
}

function ProfileNumbers({ metrics, side }: { metrics: ProfileMetrics; side: MarketSide }) {
  const status = { NEW: "Novo na EventHub", INSUFFICIENT_SAMPLE: "Ainda sem dados suficientes", UNAVAILABLE: "Dados indisponíveis" };
  return (
    <section aria-label="Indicadores do perfil" className="space-y-3 rounded-2xl border bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold">Últimos 90 dias</h2>
        <p className="text-sm text-muted-foreground">Atualizado em {date.format(new Date(metrics.asOf))}</p>
      </div>
      {metrics.state !== "AVAILABLE" ? <p className="text-sm text-muted-foreground">{status[metrics.state]}</p> : (
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div><dt className="text-sm text-muted-foreground">{side === "VENUE" ? "Pedidos por indicação" : "Pedidos recebidos"}</dt><dd className="text-2xl font-bold">{counts.format(metrics.requests ?? 0)}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Fechados desses pedidos</dt><dd className="text-2xl font-bold">{counts.format(metrics.closed ?? 0)}</dd></div>
          {metrics.conversion && (
            <div><dt className="text-sm text-muted-foreground">Conversão</dt><dd className="text-2xl font-bold">
              {new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 }).format(metrics.conversion.numerator / metrics.conversion.denominator)}
            </dd><dd className="text-xs text-muted-foreground">{metrics.conversion.numerator} de {metrics.conversion.denominator} pedidos</dd></div>
          )}
        </dl>
      )}
    </section>
  );
}

function OfferForm({ scope, profile }: { scope: MarketplaceScope; profile: MarketProfile & { reactivation?: MarketReactivation | null } }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [percent, setPercent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const command = useRef<{ payload: string; key: string }>();
  const submit = useMutation({
    mutationFn: (body: object) => {
      const payload = JSON.stringify(body);
      if (command.current?.payload !== payload) command.current = { payload, key: crypto.randomUUID() };
      return scope.api<MarketApplication>(scope.applicationsPath, { method: "POST", body, key: command.current.key });
    },
    onSuccess: (result) => {
      notifySuccess({ description: "Proposta enviada." });
      void client.invalidateQueries({ queryKey: scope.key });
      if (scope.side === "VENUE") void client.invalidateQueries({ queryKey: ["notifications", scope.key[1]] });
      navigate(`${scope.inboxUrl}/${encodeURIComponent(result.applicationId)}`);
    },
    onError: (fault) => {
      if (fault instanceof SellerMarketRequestError && fault.applicationId) {
        navigate(`${scope.inboxUrl}/${encodeURIComponent(fault.applicationId)}`, { state: { openApplication: true } });
        return;
      }
      notifyError(fault, { fallback: "Não foi possível enviar a proposta." });
      if (scope.side === "SELLER" && fault instanceof SellerMarketRequestError && fault.code === "ACTIVE_PARTNERSHIP") {
        void client.invalidateQueries({ queryKey: [...scope.key, "discovery", profile.id], exact: true });
      }
    },
  });

  function propose(event: FormEvent) {
    event.preventDefault();
    if (submit.isPending) return;
    const rateBps = toBasisPoints(percent);
    if (rateBps === null) return setError("Informe uma taxa entre 0% e 100%, com até duas casas decimais.");
    if (profile.reactivation && !confirmed) return setError("Confirme a reativação para enviar a proposta.");
    setError("");
    submit.mutate(scope.side === "SELLER" ? { venueId: profile.id, rateBps } :
      { sellerAccountId: profile.id, rateBps, ...(confirmed && profile.reactivation ? { reactivation: profile.reactivation } : {}) });
  }

  return (
    <form onSubmit={propose} className="space-y-3 rounded-2xl border bg-white p-5">
      <h2 className="text-lg font-semibold">Enviar proposta</h2>
      <label className="block max-w-xs space-y-1 text-sm font-medium">Comissão (%)
        <Input value={percent} onChange={(event) => setPercent(event.target.value)} inputMode="decimal" placeholder="Ex.: 8,50" required disabled={submit.isPending} />
      </label>
      <p className="text-sm text-muted-foreground">{commissionBasisLabel}</p>
      {profile.reactivation && <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Autorizo reativar a ficha deste vendedor se a proposta for aceita.</label>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <Button type="submit" disabled={submit.isPending}>{submit.isPending ? "Enviando…" : "Enviar proposta"}</Button>
    </form>
  );
}

export function SellerDiscoveryDetail({ side }: { side: MarketSide }) {
  const scope = useSellerMarketScope(side);
  const { profileId = "" } = useParams();
  const query = useQuery({
    queryKey: [...scope.key, "discovery", profileId], retry: false,
    queryFn: ({ signal }) => scope.api<MarketProfile & { reactivation?: MarketReactivation | null; hasActivePartnership?: boolean }>(`${scope.discoveryPath}/${encodeURIComponent(profileId)}`, { signal }),
  });
  const profile = query.data;
  const alreadySeller = side === "SELLER" && profile?.hasActivePartnership;
  return (
    <SellerMarketFrame side={side} title={profile ? profileName(profile) : "Perfil"}>
      <div className="mx-auto max-w-3xl space-y-4">
        <Button asChild variant="ghost"><Link to={scope.discoveryUrl}><ArrowLeft className="mr-2 h-4 w-4" /> Voltar para a busca</Link></Button>
        {query.isPending && <SellerDetailSkeleton profile />}
        {query.isError && <SellerLoadError message={query.error.message} onRetry={() => void query.refetch()} />}
        {profile && <>
          <div className="flex items-center gap-4 rounded-2xl border bg-white p-5">
            {profile.logoUrl ? <img src={profile.logoUrl} alt="" className="h-16 w-16 rounded-xl object-cover" /> :
              <span className="rounded-xl bg-indigo-50 p-4 text-indigo-700"><Building2 size={28} aria-hidden="true" /></span>}
            <div>
              <h2 className="text-xl font-bold">{profileName(profile)}</h2>
              <p className="text-sm text-muted-foreground">{[profile.city, profile.state].filter(Boolean).join(" · ")}</p>
              {Boolean(profile.maxGuest) && <p className="mt-1 text-sm">Até {profile.maxGuest} convidados</p>}
              {profile.eventTypes && <p className="text-sm">{profile.eventTypes}</p>}
              {profile.rentalRange && <p className="text-sm">Faixa de locação: {profile.rentalRange}</p>}
            </div>
          </div>
          {!!profile.photos?.length && <div className="grid grid-cols-2 gap-3">{profile.photos.map((photo) => <img key={photo} src={photo} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />)}</div>}
          {profile.metrics && <ProfileNumbers metrics={profile.metrics} side={side} />}
          {alreadySeller ? (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5">
              <p className="text-sm font-medium">Você já é vendedor deste espaço.</p>
              <Button asChild><Link to={`/vendedor/${encodeURIComponent(profile.id)}`}>Abrir painel do espaço</Link></Button>
            </section>
          ) : scope.canManage && <OfferForm key={profile.id} scope={scope} profile={profile} />}
        </>}
      </div>
    </SellerMarketFrame>
  );
}

const emptyFilters = { q: "", city: "", state: "", eventType: "" };

export function SellerDiscovery({ side }: { side: MarketSide }) {
  return side === "SELLER" ? <SellerVenueDiscovery /> : <VenueSellerDiscovery />;
}

function VenueSellerDiscovery() {
  const scope = useSellerMarketScope("VENUE");
  const [form, setForm] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const query = useInfiniteQuery({
    queryKey: [...scope.key, "catalog", filters],
    initialPageParam: null as string | null, retry: false,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams(Object.entries(filters).flatMap(([name, value]) => value.trim() ? [[name, value.trim()]] : []));
      if (pageParam) params.set("cursor", pageParam);
      return scope.api<MarketPage<MarketProfile>>(`${scope.discoveryPath}?${params}`, { signal });
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const profiles = query.data?.pages.flatMap((page) => page.items) ?? [];
  function field(name: "city" | "state" | "eventType", label: string, placeholder: string) {
    return <label className="flex h-10 min-w-0 items-center gap-2 rounded-full border bg-white px-3 text-sm focus-within:ring-2 focus-within:ring-ring">
      <span className="shrink-0">{label}</span>
      <input className={`min-w-0 bg-transparent outline-none ${name === "state" ? "w-10" : "w-16 flex-1"}`}
        value={form[name]} placeholder={placeholder} maxLength={name === "state" ? 2 : 120}
        onChange={(event) => setForm((current) => ({
          ...current, [name]: name === "state" ? event.target.value.toUpperCase() : event.target.value,
        }))} />
    </label>;
  }
  return (
    <SellerMarketFrame side="VENUE" title="Procurar vendedores">
      <div className="space-y-4">
        <form aria-label="Filtros de vendedores" className="flex flex-wrap items-center gap-3 rounded-3xl border bg-white p-4 shadow-sm sm:p-5" onSubmit={(event) => { event.preventDefault(); setFilters(form); }}>
          <div className="relative min-w-0 basis-full xl:flex-1">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-muted-foreground" />
            <Input type="search" aria-label="Nome do vendedor" placeholder="Nome do vendedor" className="h-10 rounded-full bg-white pl-9" maxLength={120}
              value={form.q} onChange={(event) => setForm((current) => ({ ...current, q: event.target.value }))} />
          </div>
          {field("city", "Cidade", "Todas")}{field("state", "UF", "Todas")}{field("eventType", "Tipo de evento", "Todos")}
          <Button type="submit">Buscar</Button>
        </form>
        {query.isPending && <SellerCardGridSkeleton label="Buscando perfis" profiles />}
        {query.isError && <SellerLoadError message={query.error.message} onRetry={() => void query.refetch()} />}
        {query.isSuccess && <p role="status" className="text-sm text-muted-foreground">{query.hasNextPage ? "Perfis exibidos" : "Perfis encontrados"}: {profiles.length}</p>}
        {query.isSuccess && !profiles.length && <p className="rounded-xl border bg-card p-5 text-muted-foreground">Nenhum perfil encontrado para esta busca.</p>}
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {profiles.map((profile) => (
            <li key={profile.id} className="flex flex-col gap-2 rounded-2xl border bg-white p-5">
              {profile.logoUrl && <img src={profile.logoUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />}
              <h2 className="font-semibold">{profileName(profile)}</h2>
              {(profile.city || profile.state) && <p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin size={14} /> {[profile.city, profile.state].filter(Boolean).join(" · ")}</p>}
              {!!profile.maxGuest && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Users size={14} /> Até {profile.maxGuest} convidados</p>}
              {profile.eventTypes && <p className="text-sm text-muted-foreground">{profile.eventTypes}</p>}
              <Button asChild variant="outline" className="mt-auto self-start"><Link to={`${scope.discoveryUrl}/${encodeURIComponent(profile.id)}`}>Ver perfil<span className="sr-only"> de {profileName(profile)}</span></Link></Button>
            </li>
          ))}
        </ul>
        {query.isFetchingNextPage && <SellerCardGridSkeleton label="Buscando mais perfis" profiles />}
        {query.hasNextPage && <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Carregar mais</Button>}
      </div>
    </SellerMarketFrame>
  );
}
