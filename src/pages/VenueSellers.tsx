import { FormEvent, useEffect, useId, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Search, UserCheck, UserX, Users } from "lucide-react";
import { PartnerLedger } from "@/components/contact/PartnerLedger";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProposalListPager } from "@/components/proposal/ProposalListPager";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { useListFilterState } from "@/hooks/useListFilterState";
import { settleCommittedText } from "@/lib/list-filter-text";
import { sellerDraft } from "@/lib/seller-form";
import { applySellerListStatus, sellerCadastroShareUrl, sellerSummaryCards, type SellerListCounts, type SellerListStatus } from "@/lib/seller-list";
import { publicVenueBudgetFormShareUrl } from "@/lib/public-venue-presentation";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { useVenueShareHost } from "@/lib/use-venue-share-host";
import { SellerPortalAccess } from "@/components/sellers/SellerPortalAccess";
import { SellerCategoryCommission } from "@/components/sellers/SellerCommissionSettings";
import { VenueSellerMarketTabs } from "@/components/sellers/seller-market-scope";
import { Seller, SellerPage, sellerService } from "@/services/sellers.service";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { useVenueStore } from "@/store/venueStore";
import { Permissions } from "@/types/permissions";

function errorMessage(error: unknown) {
  const response = (error as { response?: { data?: { message?: string } } })?.response;
  return response?.data?.message ?? "Não foi possível concluir a operação. Tente novamente.";
}

function sellerRate(rateBps: number | null) {
  return rateBps === null ? "Sem comissão definida" : `${(rateBps / 100).toLocaleString("pt-BR")}%`;
}

function SellerListSummaryCards({ summary }: { summary?: SellerListCounts | null }) {
  const cards = sellerSummaryCards(summary);
  const rows = [
    { label: "Total", value: cards.total, icon: Users, iconClass: "bg-violet-100 text-violet-600" },
    { label: "Ativos", value: cards.active, icon: UserCheck, iconClass: "bg-emerald-100 text-emerald-600" },
    { label: "Inativos", value: cards.inactive, icon: UserX, iconClass: "bg-violet-100 text-violet-600" },
  ];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {rows.map((card) => (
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
  );
}

function SellerEditor({ venueId, seller, onSave, onCancel }: { venueId: string; seller?: Seller; onSave: (seller: Seller) => void; onCancel?: () => void }) {
  const formId = useId();
  const [legalName, setLegalName] = useState(seller?.legalName ?? "");
  const [name, setName] = useState(seller?.name ?? "");
  const [whatsapp, setWhatsapp] = useState(seller?.whatsapp ?? "");
  const [email, setEmail] = useState(seller?.email ?? "");
  const [pix, setPix] = useState(seller?.pix ?? "");
  const [document, setDocument] = useState(seller?.document ?? "");
  const [otherHolder, setOtherHolder] = useState(Boolean(seller?.holderName));
  const [holderName, setHolderName] = useState(seller?.holderName ?? "");
  const [contactId, setContactId] = useState(seller?.partnerContactId ?? "");
  const [rate, setRate] = useState(seller?.rateBps != null ? String(seller.rateBps / 100) : "");
  const [active, setActive] = useState(seller?.enabled ?? false);
  const [linkPartner, setLinkPartner] = useState(Boolean(seller?.partnerContactId));
  const [contacts, setContacts] = useState<Array<{ id: string; name: string }>>([]);
  const [query, setQuery] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!linkPartner) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      sellerService.partners(venueId, query.trim())
        .then((items) => { if (!stale) setContacts(items); })
        .catch((error: unknown) => { if (!stale) notifyError(error, { fallback: "Não foi possível buscar os parceiros. Tente novamente." }); });
    }, 250);
    return () => { stale = true; window.clearTimeout(timer); };
  }, [linkPartner, query, venueId]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaveError("");
    const ready = sellerDraft({ name, legalName, whatsapp, email, pix, document, otherHolder, holderName, linkPartner, contactId, rate, active });
    if (ready.ok === false) {
      setSaveError(ready.message);
      return;
    }
    setSaving(true);
    try {
      onSave(seller ? await sellerService.update(venueId, seller, ready.payload) : await sellerService.create(venueId, ready.payload));
    } catch (error) {
      notifyError(error, { fallback: "Não foi possível salvar. Tente novamente." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid max-w-2xl gap-4 rounded-xl border bg-card p-5" onSubmit={save}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{seller ? "Editar vendedor" : "Novo vendedor"}</h2>
        {onCancel ? (
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Voltar
          </Button>
        ) : null}
      </div>
      <div className="grid gap-1 text-sm">
        <label htmlFor={`${formId}-link`}>Vínculo</label>
        <select id={`${formId}-link`} className="rounded-md border bg-background p-2" value={linkPartner ? "partner" : "independent"} onChange={(event) => setLinkPartner(event.target.value === "partner")}>
          <option value="independent">Pessoa independente</option>
          <option value="partner">Vincular parceiro existente</option>
        </select>
      </div>
      {linkPartner && <div className="grid gap-2">
        <Input aria-label="Buscar parceiro pelo nome" placeholder="Buscar parceiro pelo nome" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="grid gap-1 text-sm">
          <label htmlFor={`${formId}-partner`}>Parceiro</label>
          <select id={`${formId}-partner`} className="rounded-md border bg-background p-2" value={contactId} required onChange={(event) => {
            const value = event.target.value;
            setContactId(value);
            if (!name.trim()) setName(contacts.find((contact) => contact.id === value)?.name ?? "");
          }}>
            <option value="">Selecione o parceiro</option>
            {contactId && !contacts.some((contact) => contact.id === contactId) && <option value={contactId}>{seller?.partnerName ?? "Parceiro selecionado"}</option>}
            {contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
          </select>
        </div>
      </div>}
      <label className="grid gap-1 text-sm">Nome completo
        <Input autoComplete="name" required maxLength={120} value={legalName} onChange={(event) => setLegalName(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">Nome na lista
        <Input maxLength={120} placeholder="Se vazio, usa o nome completo" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">WhatsApp
        <Input inputMode="tel" autoComplete="tel" required maxLength={30} value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">E-mail
        <Input type="email" autoComplete="email" maxLength={120} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">Chave PIX
        <Input required maxLength={77} autoComplete="off" value={pix} onChange={(event) => setPix(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">CPF ou CNPJ
        <Input required maxLength={32} autoComplete="off" value={document} onChange={(event) => setDocument(event.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={otherHolder} onChange={(event) => setOtherHolder(event.target.checked)} /> A chave está em outro nome
      </label>
      {otherHolder && <label className="grid gap-1 text-sm">Nome do titular
        <Input required maxLength={120} autoComplete="off" value={holderName} onChange={(event) => setHolderName(event.target.value)} />
      </label>}
      <label className="grid gap-1 text-sm">Comissão padrão (%)
        <Input inputMode="decimal" value={rate} onChange={(event) => setRate(event.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /> Aceitar novas indicações
      </label>
      {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
      <Button type="submit" disabled={saving} className="w-fit">{saving ? "Salvando…" : "Salvar vendedor"}</Button>
    </form>
  );
}

export default function VenueSellers() {
  const { id: venueId = "", sellerId } = useParams<{ id: string; sellerId: string }>();
  const navigate = useNavigate();
  const venue = useVenueStore((state) => state.selectedVenue);
  const shareHost = useVenueShareHost(venue?.id === venueId ? venue.name : undefined);
  const permissions = useUserVenuePermissionStore((state) => state.currentUserVenuePermission?.permissions)?.split(",").map((permission) => permission.trim());
  const canManage = permissions?.includes(Permissions.MANAGE_VENUE_SELLERS) ?? false;
  const [filter, setFilter] = useListFilterState("vendedores", {
    searchInput: "",
    searchTerm: "",
    status: "all" as SellerListStatus,
    page: 1,
  });
  const { searchInput, searchTerm, status, page } = filter;
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [list, setList] = useState<SellerPage | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const base = `/venue/${encodeURIComponent(venueId)}/sellers`;

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setFilter((current) => settleCommittedText(current, current.searchInput));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput, setFilter]);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setSeller(null);
    setEditing(false);
    setList(null);
    if (sellerId) {
      sellerService.read(venueId, sellerId, controller.signal)
        .then((item) => { if (!controller.signal.aborted) setSeller(item); })
        .catch((reason: unknown) => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
    } else {
      sellerService.list(venueId, { q: searchTerm, page, status, summary: true }, controller.signal)
        .then((next) => { if (!controller.signal.aborted) setList(next); })
        .catch((reason: unknown) => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
    }
    return () => controller.abort();
  }, [venueId, sellerId, searchTerm, page, status, reload]);

  const current = seller?.sellerId === sellerId ? seller : null;
  const publicUrl = current?.enabled && venue?.id === venueId
    ? publicVenueBudgetFormShareUrl(venue.name, shareHost, current.publicCode)
    : "";

  return (
    <DashboardLayout title="Vendedores" subtitle="Gerencie indicações e comissões do espaço">
      <VenueSellerMarketTabs />
      <div className="grid gap-4">
        {sellerId && !current ? <Button asChild variant="ghost" className="w-fit"><Link to={base}>Voltar para Vendedores</Link></Button> : null}
        {error ? <div role="alert" className="rounded-lg border p-4"><p>{error}</p><Button variant="outline" className="mt-2" onClick={() => setReload((value) => value + 1)}>Tentar novamente</Button></div> : null}
        {sellerId && !current && !error && (
          <div role="status" aria-busy="true" className="rounded-xl border bg-card p-5">
            <span className="sr-only">Carregando vendedor…</span>
            <Skeleton className="h-24 motion-reduce:animate-none" />
          </div>
        )}
        {current && (
          <AnimatedFormSwitcher
            showForm={editing && canManage}
            list={
              <section className="grid gap-4">
                <Button asChild variant="ghost" className="w-fit"><Link to={base}>Voltar para Vendedores</Link></Button>
                <div className="rounded-xl border bg-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">{current.name}</h2>
                      <p className="text-sm text-muted-foreground">{current.partnerName ? `Parceiro vinculado · ${current.partnerName}` : "Vendedor independente"} · {sellerRate(current.rateBps)}</p>
                    </div>
                    {canManage && <Button type="button" variant="outline" onClick={() => setEditing(true)}>Editar vendedor</Button>}
                  </div>
                  {publicUrl && <div className="mt-3 flex flex-wrap gap-2">
                    <Input className="max-w-md" aria-label="Link de orçamento" readOnly value={publicUrl} />
                    <CopyLinkButton onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(publicUrl);
                        notifySuccess({ title: "Link copiado!", description: "Link de orçamento copiado." });
                      } catch (error) {
                        notifyError(error, { fallback: "Não foi possível copiar o link. Tente novamente." });
                      }
                    }}>Copiar link de orçamento</CopyLinkButton>
                  </div>}
                </div>
                <SellerCategoryCommission key={`${current.sellerId}:${current.version}`} venueId={venueId} sellerId={current.sellerId} canManage={canManage} />
                {permissions?.includes(Permissions.VIEW_SELLER_COMMISSIONS) && <PartnerLedger key={current.sellerId} venueId={venueId} contactId={current.sellerId} scope="seller" canPay={permissions.includes(Permissions.PAY_SELLER_COMMISSION)} canCorrect={permissions.includes(Permissions.CORRECT_SELLER_COMMISSION)} />}
                {canManage && venue?.id === venueId && <SellerPortalAccess
                  key={current.sellerId}
                  venueId={venueId}
                  venueName={venue.name}
                  seller={current}
                  canPreview={permissions?.includes(Permissions.VIEW_SELLER_COMMISSIONS) ?? false}
                  onVersionChange={(version) => setSeller((value) => value?.sellerId === current.sellerId ? { ...value, version } : value)}
                />}
              </section>
            }
            form={editing && canManage ? (
              <SellerEditor
                key={`${current.sellerId}:${current.version}`}
                venueId={venueId}
                seller={current}
                onCancel={() => setEditing(false)}
                onSave={(item) => { setSeller(item); setEditing(false); }}
              />
            ) : null}
          />
        )}
        {!sellerId && (
          <AnimatedFormSwitcher
            showForm={creating && canManage}
            list={
              <>
          <div className="mb-6 rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Buscar vendedores"
                  placeholder="Nome do vendedor"
                  value={searchInput}
                  onChange={(event) => setFilter((current) => ({ ...current, searchInput: event.target.value }))}
                  className="h-10 rounded-full bg-white pl-9"
                />
              </div>
              <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
                Situação
                <select
                  aria-label="Situação"
                  className="bg-transparent pr-1 outline-none"
                  value={status}
                  onChange={(event) => {
                    const next = event.target.value as SellerListStatus;
                    setFilter((current) => applySellerListStatus(current, next));
                  }}
                >
                  <option value="all">Todos</option>
                  <option value="active">Ativos</option>
                  <option value="inactive">Inativos</option>
                </select>
              </label>
              <CopyLinkButton
                className="h-10 shrink-0 rounded-full"
                onClick={async () => {
                  const link = sellerCadastroShareUrl(venue, venueId, shareHost);
                  if (!link) return;
                  await navigator.clipboard.writeText(link);
                  notifySuccess({
                    title: "Link copiado!",
                    description: "O link para cadastro de vendedor foi copiado.",
                  });
                }}
              >
                Link para cadastro de vendedor
              </CopyLinkButton>
              {canManage && <Button onClick={() => setCreating(true)}>Novo vendedor</Button>}
            </div>
          </div>
          <div className="shrink-0">
            <SellerListSummaryCards summary={list?.summary} />
          </div>
          <div className="mb-2 mt-4 text-sm text-muted-foreground">
            {list?.total ?? 0} vendedores
          </div>
          {error ? null : !list ? (
            <div role="status" aria-busy="true" className="space-y-3">
              <span className="sr-only">Carregando vendedores…</span>
              {[0, 1, 2].map((item) => <Skeleton key={item} className="h-16 rounded-xl motion-reduce:animate-none" />)}
            </div>
          ) : list.items.length === 0 ? (
            <p className="rounded-xl border bg-card p-5 text-muted-foreground">Nenhum vendedor encontrado.</p>
          ) : (
            <Table className="rounded-md bg-white shadow-lg">
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Vínculo</TableHead>
                  <TableHead className="text-right">Comissão</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.items.map((item) => (
                  <TableRow
                    key={item.sellerId}
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => navigate(`${base}/${encodeURIComponent(item.sellerId)}`)}
                  >
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>{item.partnerName ?? "Independente"}</TableCell>
                    <TableCell className="text-right tabular-nums">{sellerRate(item.rateBps)}</TableCell>
                    <TableCell>
                      <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${item.enabled ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
                        {item.enabled ? "Ativo" : "Inativo"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {list && <ProposalListPager page={list.page} totalPages={Math.ceil(list.total / list.pageSize)} onPageChange={(next) => setFilter((current) => ({ ...current, page: next }))} />}
              </>
            }
            form={creating && canManage ? (
              <SellerEditor
                venueId={venueId}
                onCancel={() => setCreating(false)}
                onSave={(item) => {
                  setCreating(false);
                  navigate(`${base}/${encodeURIComponent(item.sellerId)}`);
                }}
              />
            ) : null}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
