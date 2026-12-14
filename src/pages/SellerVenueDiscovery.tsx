import { useEffect, useState, type FormEvent } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Building2, ChevronDown, ClipboardList, MapPin, Search } from "lucide-react";
import { SellerMarketplaceLayout } from "@/components/sellers/SellerMarketplaceLayout";
import { SellerVenueDiscoveryCard } from "@/components/sellers/SellerVenueDiscoveryCard";
import { SellerKpiCard, SellerKpiSkeletonGrid, SellerLoadError } from "@/components/sellers/seller-panel-chrome";
import { SellerCardGridSkeleton } from "@/components/sellers/seller-loading";
import { useSellerMarketScope } from "@/components/sellers/seller-market-scope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useListFilterState } from "@/hooks/useListFilterState";
import type { MarketVenuePage, MarketVenueSummary } from "@/lib/seller-marketplace";

const states = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
const initialFilters = { searchInput: "", q: "", state: "", city: "", eventType: "", guests: "" };
const count = new Intl.NumberFormat("pt-BR");
const filtersWithInput = [
  { field: "city", label: "Cidade", maxLength: 120 },
  { field: "eventType", label: "Tipo de evento", maxLength: 80 },
  { field: "guests", label: "Capacidade mínima", numeric: true },
] as const;

function VenueDiscoverySummary({ summary }: { summary: MarketVenueSummary }) {
  return (
    <section aria-label="Indicadores da busca" className="grid gap-3 md:grid-cols-3">
      <SellerKpiCard label="Espaços encontrados" value={count.format(summary.matchedSpaces)} icon={Building2} iconClass="bg-violet-100 text-violet-700" />
      <SellerKpiCard label="Cidades nos resultados" value={count.format(summary.matchedCities)} icon={MapPin} iconClass="bg-violet-100 text-violet-700" />
      <SellerKpiCard label="Solicitações em andamento" value={count.format(summary.openApplications)} icon={ClipboardList} iconClass="bg-violet-100 text-violet-700" />
    </section>
  );
}

function VenueDiscoveryInputFilter({ value, label, maxLength, numeric = false, onApply }: {
  value: string;
  label: string;
  maxLength?: number;
  numeric?: boolean;
  onApply: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = String(new FormData(event.currentTarget).get("value") ?? "").trim();
    onApply(numeric && raw ? String(Number(raw)) : raw);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="h-10 max-w-full justify-between gap-2 rounded-full px-3 font-normal">
          <span className="truncate">{label}{value && ` · ${value}`}</span>
          <ChevronDown size={15} aria-hidden="true" className="shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-w-[calc(100vw-2rem)]">
        <form onSubmit={apply} className="space-y-3">
          <label className="block space-y-1 text-sm font-medium">
            <span>{numeric ? "Capacidade mínima de convidados" : label}</span>
            <Input name="value" defaultValue={value} maxLength={maxLength} type={numeric ? "number" : "text"}
              min={numeric ? 1 : undefined} max={numeric ? 100000 : undefined} step={numeric ? 1 : undefined} />
          </label>
          <Button type="submit" size="sm">Aplicar</Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

export default function SellerVenueDiscovery() {
  const scope = useSellerMarketScope("SELLER");
  const [filters, setFilters] = useListFilterState(`catalogo-espacos-${scope.key[1]}`, initialFilters);
  const { searchInput, ...active } = filters;

  useEffect(() => {
    const handle = setTimeout(() => setFilters((current) => ({ ...current, q: current.searchInput.trim() })), 300);
    return () => clearTimeout(handle);
  }, [searchInput, setFilters]);

  const query = useInfiniteQuery({
    queryKey: [...scope.key, "catalog", active],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams(Object.entries(active).filter(([, value]) => value !== ""));
      if (pageParam) params.set("cursor", pageParam);
      return scope.api<MarketVenuePage>(`${scope.discoveryPath}?${params}`, { signal });
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const summary = query.data?.pages[0]?.summary;
  const venues = query.data?.pages.flatMap((page) => page.items) ?? [];
  const hasFilters = Boolean(searchInput || Object.values(active).some(Boolean));
  const matching = summary?.matchedSpaces;

  return (
    <SellerMarketplaceLayout title="Procurar espaços" action={
      <Button asChild variant="outline"><Link to={scope.settingsUrl}>Meu perfil de vendedor</Link></Button>
    }>
      <div className="space-y-4" aria-busy={query.isPending}>
        {query.isPending && <SellerKpiSkeletonGrid count={3} columns="md:grid-cols-3" />}
        {summary && <VenueDiscoverySummary summary={summary} />}

        <section aria-label="Filtros do catálogo" className="flex flex-wrap items-center gap-3 rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
          <div className="relative min-w-0 basis-full xl:flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label="Buscar espaço pelo nome" placeholder="Buscar espaço pelo nome" className="h-10 rounded-full pl-9"
              maxLength={120} value={searchInput} onChange={(event) => setFilters((current) => ({ ...current, searchInput: event.target.value }))} />
          </div>
          <label className="flex h-10 items-center gap-2 rounded-full border px-3 text-sm">
            UF
            <select value={active.state} className="bg-transparent"
              onChange={(event) => setFilters((current) => ({ ...current, state: event.target.value, city: "" }))}>
              <option value="">Todas</option>
              {states.map((state) => <option key={state} value={state}>{state}</option>)}
            </select>
          </label>
          {filtersWithInput.map(({ field, label, ...options }) => (
            <VenueDiscoveryInputFilter key={field} label={label} value={active[field]} {...options}
              onApply={(value) => setFilters((current) => ({ ...current, [field]: value }))} />
          ))}
          {hasFilters && <Button type="button" variant="link" className="px-2" onClick={() => setFilters(initialFilters)}>Limpar filtros</Button>}
        </section>

        {query.isPending && <SellerCardGridSkeleton label="Buscando espaços" profiles />}
        {query.isError && !query.isFetchNextPageError && (
          <SellerLoadError message="Não foi possível carregar os espaços." onRetry={() => void query.refetch()} />
        )}
        {matching !== undefined && <p role="status" className="text-sm font-medium">{count.format(matching)} {matching === 1 ? "espaço encontrado" : "espaços encontrados"}</p>}
        {matching === 0 && <p className="rounded-2xl border bg-white p-5 text-sm text-muted-foreground">Nenhum espaço encontrado para esta busca.</p>}
        {!!venues.length && (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {venues.map((venue) => <li key={venue.id} className="min-w-0"><SellerVenueDiscoveryCard venue={venue} href={`${scope.discoveryUrl}/${encodeURIComponent(venue.id)}`} /></li>)}
          </ul>
        )}
        {query.isFetchingNextPage && <SellerCardGridSkeleton label="Buscando mais espaços" profiles />}
        {query.isFetchNextPageError && (
          <SellerLoadError message="Não foi possível carregar mais espaços." onRetry={() => void query.fetchNextPage()} />
        )}
        {query.hasNextPage && !query.isFetchNextPageError && <Button variant="outline" disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}>Carregar mais</Button>}
      </div>
    </SellerMarketplaceLayout>
  );
}
