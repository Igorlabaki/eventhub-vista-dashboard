import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useId, useRef, useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { Building2, Download, Printer, Search } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { SellerMarketplaceLayout, useSellerSpace } from "@/components/sellers/SellerMarketplaceLayout";
import { SellerSpaceCard } from "@/components/sellers/SellerSpaceCard";
import { SellerMarketFrame, useSellerMarketScope, type MarketplaceScope } from "@/components/sellers/seller-market-scope";
import { SellerLoadError } from "@/components/sellers/seller-panel-chrome";
import { SellerCardGridSkeleton, SellerFieldSkeleton } from "@/components/sellers/seller-loading";
import { Button } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useListFilterState } from "@/hooks/useListFilterState";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { readSellerAccount, type MarketPage, type MarketSide, type SellerPublication, type SellerSpace, type SellerSpaceLink, type VenueRecruitment } from "@/lib/seller-marketplace";
import { loadSellerSpace, readSellerOverview, sellerSpaceAccess } from "@/lib/seller-session";
import { copyIndication } from "@/services/partner-portal.service";
import SellerVenueChoice from "./SellerVenueChoice";
import { indicationShareUrl } from "./PartnerPortal";

export function visibleSellerSpaces(spaces: SellerSpace[], query: string) {
  const needle = query.trim().toLocaleLowerCase("pt-BR");
  if (!needle) return spaces;
  return spaces.filter((space) => space.name.toLocaleLowerCase("pt-BR").includes(needle));
}

export function SellerSpacesList({
  spaces,
  query,
  onQueryChange,
  pending = false,
}: {
  spaces: SellerSpace[];
  query: string;
  onQueryChange: (value: string) => void;
  pending?: boolean;
}) {
  const visible = visibleSellerSpaces(spaces, query);
  return (
    <div className="space-y-4">
      <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Nome da casa"
            aria-label="Buscar pelo nome da casa"
            className="h-10 rounded-full bg-white pl-9"
          />
        </div>
      </div>
      {pending ? <SellerCardGridSkeleton label="Buscando seus espaços" /> : visible.length === 0 ? (
        <p className="rounded-2xl border bg-white px-5 py-4 text-sm text-muted-foreground">Nenhuma casa combina com o texto.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((space) => <li key={space.venueId}><SellerSpaceCard space={space} /></li>)}
        </ul>
      )}
    </div>
  );
}

function AccountSpaces() {
  const scope = useSellerMarketScope("SELLER");
  const account = readSellerAccount();
  const location = useLocation();
  const [filter, setFilter] = useListFilterState("espacos-vendedor", { query: "" });
  const spaces = useInfiniteQuery({
    queryKey: [...scope.key, "spaces"], initialPageParam: null as string | null, retry: false,
    queryFn: ({ pageParam, signal }) => scope.api<MarketPage<SellerSpace>>(pageParam ? `/spaces?cursor=${encodeURIComponent(pageParam)}` : "/spaces", { signal }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = spaces.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <SellerMarketplaceLayout title="Espaços" subtitle="Casas em que você já atua como vendedor">
      {location.state?.unavailableSpace && <p role="status" className="mb-4 rounded-lg bg-indigo-50 p-3">Este espaço está indisponível para sua conta.</p>}
      {spaces.error && <SellerLoadError message={spaces.error.message} onRetry={() => void spaces.refetch()} />}
      {spaces.isSuccess && !rows.length && (
        <section className="space-y-3 rounded-2xl border bg-white p-6">
          <Building2 aria-hidden="true" className="text-indigo-700" />
          <h2 className="text-xl font-semibold">Você ainda não tem espaços</h2>
          <p className="text-sm text-muted-foreground">Quando uma proposta for aceita, o espaço aparece aqui com os dados e seu link de indicação.</p>
          {account?.capabilities.discovery && <Button asChild><Link to={scope.discoveryUrl}><Search size={18} className="mr-2" /> Procurar espaços</Link></Button>}
        </section>
      )}
      {(spaces.isPending || rows.length > 0) && (
        <SellerSpacesList
          spaces={rows}
          query={filter.query}
          pending={spaces.isPending}
          onQueryChange={(query) => setFilter((current) => ({ ...current, query }))}
        />
      )}
      {spaces.isFetchingNextPage && <div className="mt-4"><SellerCardGridSkeleton label="Buscando mais espaços" /></div>}
      {spaces.hasNextPage && <Button className="mt-4" variant="outline" disabled={spaces.isFetchingNextPage} onClick={() => void spaces.fetchNextPage()}>Carregar mais</Button>}
    </SellerMarketplaceLayout>
  );
}

export function SellerSpaces() {
  return readSellerAccount() ? <AccountSpaces /> : <SellerVenueChoice />;
}

export function SellerIndicationQr({ link, linkTreeUrl, venueName }: { link: string; linkTreeUrl?: string; venueName: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [downloadError, setDownloadError] = useState(false);

  async function copyLink(address: string) {
    const copied = await copyIndication(address, (url) => navigator.clipboard.writeText(url)).catch(() => false);
    if (copied) {
      notifySuccess({ title: "Link copiado", description: "O endereço está na área de transferência." });
    } else {
      notifyError(undefined, { fallback: "Não foi possível copiar o link. Tente novamente." });
    }
  }

  function downloadQr() {
    if (!canvas.current) return;
    const download = document.createElement("a");
    try {
      download.href = canvas.current.toDataURL("image/png");
      download.download = "qr-code-indicacao.png";
      download.hidden = true;
      document.body.append(download);
      download.click();
      setDownloadError(false);
    } catch {
      setDownloadError(true);
    } finally {
      download.remove();
    }
  }

  return (
    <section id="seller-indication-qr" aria-labelledby="seller-indication-qr-title"
      className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 rounded-2xl border bg-white p-5 text-center sm:p-8">
      <style>{`
        @media print {
          @page { margin: 0; }
          body:has(#seller-indication-qr) * { visibility: hidden; }
          #seller-indication-qr, #seller-indication-qr * { visibility: visible; }
          #seller-indication-qr {
            position: absolute;
            inset: 12mm 0 auto;
            border: 0;
            max-width: none;
            padding: 0;
            color: black;
            break-inside: avoid;
          }
          #seller-indication-qr .print-qr-description { display: none; }
          #seller-indication-qr .print-qr-code { width: 65mm; }
        }
      `}</style>
      <div>
        <h2 id="seller-indication-qr-title" className="text-xl font-semibold sm:text-2xl">QR Code de indicação</h2>
        <p className="mt-2 hidden text-lg font-medium print:block">{venueName}</p>
        <p className="print-qr-description mt-2 text-sm text-muted-foreground">Ao escanear, o cliente abre o formulário de orçamento.</p>
      </div>
      <div className="print-qr-code w-56 max-w-full">
        <QRCodeCanvas ref={canvas} value={link} size={768} level="M" marginSize={4}
          role="img" aria-label={`QR Code do formulário de orçamento de ${venueName}`}
          style={{ width: "100%", height: "auto" }} />
      </div>
      <div className="flex w-full flex-col justify-center gap-2 sm:flex-row sm:flex-wrap print:hidden">
        <Button type="button" onClick={downloadQr}>
          <Download aria-hidden="true" /> Baixar QR Code
        </Button>
        <Button type="button" variant="outline" onClick={() => window.print()}>
          <Printer aria-hidden="true" /> Imprimir
        </Button>
        <CopyLinkButton onClick={() => void copyLink(link)}>Copiar link</CopyLinkButton>
        {linkTreeUrl && <CopyLinkButton onClick={() => void copyLink(linkTreeUrl)}>Copiar Linktree</CopyLinkButton>}
      </div>
      {downloadError && <ErrorFeedback fallback="Não foi possível baixar o QR Code. Tente novamente." />}
    </section>
  );
}

export function SellerIndicationLink() {
  const { venueId = "" } = useParams();
  const space = useSellerSpace(venueId);
  const access = sellerSpaceAccess(venueId);
  const legacy = useQuery({
    queryKey: ["seller-market", "legacy-link", venueId, access?.session],
    enabled: access?.mode === "legacy", retry: false,
    queryFn: async () => {
      if (!access) throw new Error("Entre novamente para acessar o link.");
      const value = await loadSellerSpace(access, "/link", readSellerOverview);
      if (typeof value === "string") throw new Error("Não foi possível carregar seu link.");
      return value as SellerSpaceLink;
    },
  });
  const query = access?.mode === "account" ? space : legacy;
  const link = query.data ? indicationShareUrl(query.data, typeof window === "undefined" ? null : window.location.origin) : "";
  return <SellerMarketplaceLayout title="Link de indicação" subtitle="Compartilhe sua indicação neste espaço">
    {access && query.isPending && <SellerFieldSkeleton label="Preparando o QR Code de indicação" />}
    {!access && <p>Entre novamente para acessar o link. <Link className="underline" to="/vendedor/entrar">Entrar</Link></p>}
    {query.error && <SellerLoadError message={query.error.message} onRetry={() => void query.refetch()} />}
    {access && query.data && link && (
      <SellerIndicationQr key={link} link={link} venueName={query.data.venue.name}
        linkTreeUrl={!query.isFetching && !query.error ? query.data.linkTreeUrl : undefined} />
    )}
  </SellerMarketplaceLayout>;
}

type Publication = SellerPublication | VenueRecruitment;
function PublicationForm({ scope, path, publication }: { scope: MarketplaceScope; path: string; publication: Publication }) {
  const client = useQueryClient();
  const id = useId();
  const isSeller = "discoverable" in publication;
  const [visible, setVisible] = useState(isSeller ? publication.discoverable : publication.acceptingApplications);
  const [metrics, setMetrics] = useState(publication.shareMetrics);
  const [shareSellerMetrics, setShareSellerMetrics] = useState(!isSeller && publication.shareSellerMetrics);
  const [linkTreeEnabled, setLinkTreeEnabled] = useState(!isSeller && Boolean(publication.linkTreeEnabled));
  const [name, setName] = useState(isSeller ? publication.displayName ?? "" : "");
  const [city, setCity] = useState(isSeller ? publication.city ?? "" : "");
  const [state, setState] = useState(isSeller ? publication.state ?? "" : "");
  const [range, setRange] = useState(!isSeller ? publication.rentalRange ?? "" : "");
  const [eventTypes, setEventTypes] = useState(publication.eventTypes ?? "");
  const update = useMutation({
    mutationFn: (body: object) => scope.api<Publication>(path, { method: "PATCH", body }),
    onSuccess: async () => {
      if (!isSeller) notifySuccess({ title: "Preferências salvas" });
      await client.invalidateQueries({ queryKey: scope.key });
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (update.isPending || !scope.canManage) return;
    const common = { expectedVersion: publication.version, shareMetrics: metrics, eventTypes: eventTypes.trim() || null };
    update.mutate(isSeller ? { ...common, discoverable: visible, displayName: name.trim(), city: city.trim() || null, state: state.trim() || null } :
      { ...common, acceptingApplications: visible, shareSellerMetrics, linkTreeEnabled, rentalRange: range.trim() || null });
  }

  const feedback = update.error && (
    <div role="alert" className="space-y-2 text-sm text-red-800">
      <ErrorFeedback error={update.error} fallback="Não foi possível salvar as preferências." />
      <Button type="button" size="sm" variant="outline" onClick={() => void client.invalidateQueries({ queryKey: [...scope.key, "publication"] })}>Recarregar preferências</Button>
    </div>
  );

  if (!isSeller) {
    const disabled = update.isPending || !scope.canManage;
    const switches = [
      { key: "publication", label: "Mostrar o espaço na busca e receber propostas de vendedores", checked: visible, onChange: setVisible },
      { key: "metrics", label: "Publicar os indicadores permitidos dos últimos 90 dias", checked: metrics, onChange: setMetrics },
      { key: "seller-metrics", label: "Autorizar que indicações desta casa componham os agregados dos seus vendedores", checked: shareSellerMetrics, onChange: setShareSellerMetrics },
      { key: "link-tree", label: "Liberar o Linktree da casa para todos os vendedores ativos", checked: linkTreeEnabled, onChange: setLinkTreeEnabled },
    ];
    return (
      <form onSubmit={submit} className="max-w-4xl overflow-hidden rounded-2xl border bg-white shadow-sm">
        <fieldset disabled={disabled} className="divide-y">
          <section aria-labelledby={`${id}-visibility`} className="px-5 py-4">
            <h2 id={`${id}-visibility`} className="mb-2 font-semibold">Visibilidade e indicadores</h2>
            <div className="divide-y">
              {switches.map((item) => (
                <div key={item.key} className="flex min-h-12 items-center justify-between gap-4 py-2">
                  <label htmlFor={`${id}-${item.key}`} className="text-sm">{item.label}</label>
                  <Switch id={`${id}-${item.key}`} checked={item.checked} onCheckedChange={item.onChange} disabled={disabled} />
                </div>
              ))}
            </div>
          </section>
          <section aria-labelledby={`${id}-details`} className="space-y-3 px-5 py-4">
            <h2 id={`${id}-details`} className="font-semibold">Informações divulgadas</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1 text-sm font-medium">Tipos de evento
                <Input maxLength={240} value={eventTypes} onChange={(event) => setEventTypes(event.target.value)} placeholder="Ex.: Casamentos, eventos corporativos" />
              </label>
              <label className="block space-y-1 text-sm font-medium">Faixa de locação que deseja divulgar
                <Input maxLength={120} value={range} onChange={(event) => setRange(event.target.value)} placeholder="Opcional" />
              </label>
            </div>
          </section>
          {scope.canManage && <div className="flex justify-end px-5 py-4"><Button type="submit">{update.isPending ? "Salvando…" : "Salvar preferências"}</Button></div>}
        </fieldset>
        {feedback && <div className="border-t px-5 py-4">{feedback}</div>}
      </form>
    );
  }

  return <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-2xl border bg-white p-5">
    <fieldset disabled={update.isPending || !scope.canManage} className="space-y-4">
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />
        Aparecer na busca e receber propostas de espaços</label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={metrics} onChange={(event) => setMetrics(event.target.checked)} />
        Publicar os indicadores permitidos dos últimos 90 dias</label>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_5rem]">
        <label className="block text-sm font-medium">Nome do perfil<Input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="block text-sm font-medium">Cidade de atuação<Input maxLength={120} value={city} onChange={(event) => setCity(event.target.value)} /></label>
        <label className="block text-sm font-medium">UF<Input maxLength={2} pattern="[A-Za-z]{2}" value={state} onChange={(event) => setState(event.target.value.toUpperCase())} /></label>
      </div>
      <label className="block text-sm font-medium">Tipos de evento<Input maxLength={240} value={eventTypes} onChange={(event) => setEventTypes(event.target.value)} placeholder="Ex.: Casamentos, eventos corporativos" /></label>
      {scope.canManage && <Button type="submit">{update.isPending ? "Salvando…" : "Salvar preferências"}</Button>}
    </fieldset>
    {feedback}
  </form>;
}

export function SellerDiscoveryPreferences({ side }: { side: MarketSide }) {
  const scope = useSellerMarketScope(side);
  const path = side === "SELLER" ? "/discovery-profile" : "/seller-recruitment";
  const query = useQuery({ queryKey: [...scope.key, "publication"], retry: false, queryFn: ({ signal }) => scope.api<Publication>(path, { signal }) });
  return <SellerMarketFrame side={side} title={side === "SELLER" ? "Meu perfil" : "Preferências de vendedores"}>
    <div className="space-y-4">
      {query.isPending && <SellerFieldSkeleton label="Buscando preferências" fields={side === "SELLER" ? 5 : 3} />}
      {query.error && <SellerLoadError message={query.error.message} onRetry={() => void query.refetch()} />}
      {query.data && <PublicationForm key={JSON.stringify([...scope.key, query.data.version])} scope={scope} path={path} publication={query.data} />}
    </div>
  </SellerMarketFrame>;
}
