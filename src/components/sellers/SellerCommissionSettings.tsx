import { useEffect, useState, type FormEvent, type Ref } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, Percent, Search, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AnimatedFormSwitcher } from "@/components/ui/animated-form-switcher";
import { useListFilterState } from "@/hooks/useListFilterState";
import { settleCommittedText } from "@/lib/list-filter-text";
import { SELLER_RATE_ICON, SellerKpiCard, SellerKpiSkeletonGrid, sellerPercent } from "@/components/sellers/seller-panel-chrome";
import { SellerLoading } from "@/components/sellers/seller-loading";
import {
  incentiveCountLabel,
  incentiveEmptyCopy,
  incentiveSummary,
  incentiveSummaryCards,
  visibleIncentives,
  type IncentiveReach,
} from "@/lib/seller-incentives-list";
import { readSellerAccount, SellerMarketRequestError, vendorMarketApi, venueMarketApi } from "@/lib/seller-marketplace";

export function showPublicCategoryChoiceHint(categoryCount: number, publicCategoriesEnabled: boolean) {
  return categoryCount > 1 && !publicCategoriesEnabled;
}

type Category = { id: string; name: string };
type CategorySettings = {
  generalRateBps: number | null;
  categories: Category[];
  rates: { rentalCategoryId: string; rateBps: number }[];
};
type Offer = {
  id: string;
  name: string;
  rentalCategoryId: string;
  partnershipId: string | null;
  rateBps: number;
  eventFrom: string | null;
  eventThrough: string | null;
  weekdays: string;
  confirmThrough: string | null;
};
type OfferSettings = {
  categories: Category[];
  offers: Offer[];
  sellers: { id: string; sellerName: string | null }[];
  publicCategoriesEnabled: boolean;
};
type SellerIncentives = {
  generalRateBps: number;
  standards: (Category & { rateBps: number })[];
  offers: (Offer & { categoryName: string; standardRateBps: number; acceptedAt: string | null })[];
  history: (Offer & { categoryName?: string; acceptedAt: string })[];
  asOf?: string;
  activeAccepted?: ActiveSellerIncentive[];
};

export type ActiveSellerIncentive = Offer & {
  categoryName: string;
  acceptedAt: string;
  nextLimitOn: string | null;
};

export type ActiveIncentiveFilters = { q: string; category: string; deadline: "" | "soon" | "later" | "none" };

function addCivilDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function foldIncentiveName(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function activeIncentiveDeadline(nextLimitOn: string | null, asOf: string): "soon" | "later" | "none" {
  if (!nextLimitOn) return "none";
  const limit = addCivilDays(asOf, 7);
  if (nextLimitOn >= asOf && nextLimitOn <= limit) return "soon";
  return "later";
}

export function activeIncentiveSummary(rows: ActiveSellerIncentive[], asOf: string) {
  return {
    active: rows.length,
    categories: new Set(rows.map((row) => row.rentalCategoryId)).size,
    expiring: rows.filter((row) => activeIncentiveDeadline(row.nextLimitOn, asOf) === "soon").length,
  };
}

export function filterActiveIncentives(rows: ActiveSellerIncentive[], asOf: string, filters: ActiveIncentiveFilters) {
  const needle = foldIncentiveName(filters.q.trim());
  return rows.filter((row) => {
    if (filters.category && row.rentalCategoryId !== filters.category) return false;
    if (filters.deadline && activeIncentiveDeadline(row.nextLimitOn, asOf) !== filters.deadline) return false;
    return !needle || foldIncentiveName(row.name).includes(needle);
  });
}

export function listSellerIncentiveRows(active: ActiveSellerIncentive[], history: SellerIncentives["history"]): ActiveSellerIncentive[] {
  const activeIds = new Set(active.map((row) => row.id));
  const closed = history.filter((item) => !activeIds.has(item.id)).map((item): ActiveSellerIncentive => ({
    id: item.id,
    name: item.name,
    rentalCategoryId: item.rentalCategoryId,
    partnershipId: item.partnershipId,
    rateBps: item.rateBps,
    eventFrom: item.eventFrom,
    eventThrough: item.eventThrough,
    weekdays: item.weekdays,
    confirmThrough: item.confirmThrough,
    categoryName: item.categoryName ?? "",
    acceptedAt: item.acceptedAt,
    nextLimitOn: null,
  })).sort((left, right) => right.acceptedAt.localeCompare(left.acceptedAt) || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
  return [...active, ...closed];
}

const sellerSection = "rounded-2xl border bg-white p-5 shadow-sm";
const sellerSectionTitle = "text-base font-semibold text-slate-800";
const weekdays = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const selectClass = "h-10 rounded-md border border-input bg-background px-3 text-sm";
const panel = "grid gap-4 rounded-xl border bg-card p-5";
const formatter = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 });
const percent = (rate: number) => formatter.format(rate / 10000);

function rateFromText(value: string) {
  if (!/^\d{1,3}([,.]\d{1,2})?$/.test(value.trim())) throw new Error("Informe uma comissão de 0% a 100%.");
  const rate = Math.round(Number(value.replace(",", ".")) * 100);
  if (rate > 10000) throw new Error("Informe uma comissão de 0% a 100%.");
  return rate;
}

function errorText(error: unknown, fallback: string) {
  return error instanceof SellerMarketRequestError || (error instanceof Error && error.message.startsWith("Informe"))
    ? error.message : fallback;
}

function dateLabel(value: string) {
  return value.split("-").reverse().join("/");
}

function OfferDates({ offer }: { offer: Offer }) {
  return (
    <div className="grid gap-1 text-sm text-muted-foreground">
      <p>{offer.eventFrom && offer.eventThrough ? `Datas do evento: ${dateLabel(offer.eventFrom)} a ${dateLabel(offer.eventThrough)}` : "Qualquer data de evento"}</p>
      {offer.confirmThrough && <p>Confirmar reserva até {dateLabel(offer.confirmThrough)}</p>}
    </div>
  );
}

function WeekdayPills({ weekdays: value }: { weekdays: string }) {
  const days = value ? value.split(",").map((day) => weekdays[Number(day)]).filter(Boolean) : [];
  if (!days.length) return null;
  return <ul className="flex flex-wrap gap-1">{days.map((day) => <li key={day} className="rounded-full border px-2 py-0.5 text-xs">{day}</li>)}</ul>;
}

const weekdayLabels = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function weekdayIndexes(value: string) {
  if (!value.trim()) return [];
  return [...new Set(value.split(",").map((part) => Number(part.trim())).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort((a, b) => a - b);
}

function weekdaySpan(indexes: number[]) {
  const labels = indexes.map((day) => weekdayLabels[day]);
  const consecutive = indexes.every((day, index) => index === 0 || day === indexes[index - 1] + 1);
  if (labels.length === 1) return labels[0];
  if (!consecutive) return labels.length === 2 ? `${labels[0]} e ${labels[1]}` : `${labels.slice(0, -1).join(", ")} e ${labels[labels.length - 1]}`;
  return `${labels[0]} a ${labels[labels.length - 1]}`;
}

function offerScope(offer: Offer) {
  const indexes = weekdayIndexes(offer.weekdays);
  const days = indexes.length > 0 && indexes.length < 7 ? weekdaySpan(indexes) : "";
  const dates = offer.eventFrom && offer.eventThrough ? `${dateLabel(offer.eventFrom)} a ${dateLabel(offer.eventThrough)}` : "";
  if (days && dates) return `Para eventos de ${days}, de ${dates}`;
  if (days) return `Para eventos de ${days}`;
  if (dates) return `Para eventos de ${dates}`;
  return "Para qualquer data de evento";
}

function RateRow({ category, rate, general, canManage, save }: {
  category: Category; rate: number | undefined; general: number | null; canManage: boolean;
  save: (value: number | null) => Promise<void>;
}) {
  const [value, setValue] = useState(rate === undefined ? "" : String(rate / 100));
  const mutation = useMutation({ mutationFn: () => save(value.trim() ? rateFromText(value) : null) });
  const effective = general === null ? null : Math.max(general, rate ?? general);
  return (
    <form className="grid gap-2 border-t pt-3" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{category.name}</span>
        {effective !== null && <span className="text-sm">Padrão efetivo {percent(effective)}</span>}
      </div>
      {canManage && <div className="flex flex-wrap gap-2">
        <Input className="max-w-48" aria-label={`Taxa própria de ${category.name} (%)`} inputMode="decimal"
          placeholder="Usar padrão geral" value={value} onChange={(event) => setValue(event.target.value)} />
        <Button type="submit" variant="outline" disabled={mutation.isPending}>Salvar taxa</Button>
      </div>}
      {mutation.isError && <p role="alert" className="text-sm text-destructive">{errorText(mutation.error, "Não foi possível salvar a taxa.")}</p>}
    </form>
  );
}

export function SellerCategoryCommission({ venueId, sellerId, canManage }: { venueId: string; sellerId: string; canManage: boolean }) {
  const client = useQueryClient();
  const key = ["seller-category-commission", venueId, sellerId];
  const api = venueMarketApi(venueId);
  const path = `/sellers/${encodeURIComponent(sellerId)}`;
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api<CategorySettings>(`${path}/commission-settings`, { signal }) });
  return (
    <section className={panel}>
      <h2 className="text-lg font-semibold">Comissão por categoria</h2>
      {query.isPending && <Skeleton className="h-12" />}
      {query.isError && <Button variant="outline" className="w-fit" onClick={() => void query.refetch()}>Tentar carregar taxas novamente</Button>}
      {query.data && <>
        <p className="text-sm text-muted-foreground">Padrão geral {query.data.generalRateBps === null ? "pendente de definição" : percent(query.data.generalRateBps)}</p>
        {!query.data.categories.length && <p className="text-sm text-muted-foreground">Cadastre categorias em Metas e Preços.</p>}
        {query.data.categories.map((category) => {
          const rate = query.data.rates.find((item) => item.rentalCategoryId === category.id)?.rateBps;
          return <RateRow key={`${category.id}:${rate ?? "standard"}`} category={category}
            rate={rate} general={query.data.generalRateBps} canManage={canManage} save={async (rateBps) => {
              await api(`${path}/category-rates/${encodeURIComponent(category.id)}`, { method: "PUT", body: { rateBps } });
              await client.invalidateQueries({ queryKey: key });
            }} />;
        })}
      </>}
    </section>
  );
}

function OfferForm({ settings, offer, save, cancel }: {
  settings: OfferSettings; offer?: Offer; save: (body: unknown) => Promise<void>; cancel: () => void;
}) {
  const [selectedDays, setSelectedDays] = useState(() => offer?.weekdays ? offer.weekdays.split(",").map(Number) : []);
  const mutation = useMutation({
    mutationFn: (form: FormData) => {
      const field = (key: string) => String(form.get(key) ?? "").trim();
      const eventFrom = field("from");
      const eventThrough = field("through");
      if (Boolean(eventFrom) !== Boolean(eventThrough) || eventFrom > eventThrough) {
        throw new Error("Informe a primeira e a última data do evento em ordem cronológica.");
      }
      return save({
        name: field("name"), rentalCategoryId: field("category"), partnershipId: field("seller") || null,
        rateBps: rateFromText(field("rate")), weekdays: selectedDays,
        eventFrom: eventFrom || null, eventThrough: eventThrough || null, confirmThrough: field("confirm") || null,
      });
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate(new FormData(event.currentTarget));
  }
  return (
    <form onSubmit={submit} className="grid gap-4 rounded-lg border p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Nome da oferta<Input required name="name" maxLength={120} defaultValue={offer?.name} /></label>
        <label className="grid gap-1 text-sm">Comissão (%)<Input required name="rate" inputMode="decimal" defaultValue={offer && offer.rateBps / 100} /></label>
        <label className="grid gap-1 text-sm">Categoria de locação
          <select required className={selectClass} name="category" defaultValue={offer?.rentalCategoryId ?? ""}>
            <option value="">Selecione uma categoria</option>
            {settings.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Vendedores
          <select className={selectClass} name="seller" defaultValue={offer?.partnershipId ?? ""}>
            <option value="">Todos os vendedores</option>
            {offer?.partnershipId && !settings.sellers.some(({ id }) => id === offer.partnershipId) &&
              <option value={offer.partnershipId}>Vendedor inativo</option>}
            {settings.sellers.map((item) => <option key={item.id} value={item.id}>{item.sellerName || "Vendedor"}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Primeira data do evento<Input type="date" name="from" defaultValue={offer?.eventFrom ?? ""} /></label>
        <label className="grid gap-1 text-sm">Última data do evento<Input type="date" name="through" defaultValue={offer?.eventThrough ?? ""} /></label>
      </div>
      <fieldset className="grid gap-2 text-sm">
        <legend className="font-medium">Dias da semana</legend>
        <div className="flex flex-wrap gap-3">
          {weekdays.map((day, index) => <label key={day} className="flex items-center gap-1.5">
            <input type="checkbox" checked={selectedDays.includes(index)} onChange={({ target }) => {
              setSelectedDays((previous) => target.checked ? [...previous, index] : previous.filter((value) => value !== index));
            }} />{day}
          </label>)}
        </div>
      </fieldset>
      <label className="grid max-w-xs gap-1 text-sm">Confirmar reserva até (opcional)
        <Input type="date" name="confirm" defaultValue={offer?.confirmThrough ?? ""} />
      </label>
      {offer && <p className="text-sm text-muted-foreground">Ao publicar a nova versão, os vendedores precisarão aceitá-la.</p>}
      {mutation.isError && <p role="alert" className="text-sm text-destructive">{errorText(mutation.error, "Não foi possível publicar a oferta.")}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={mutation.isPending}>{offer ? "Publicar nova versão" : "Publicar oferta"}</Button>
        <Button type="button" variant="outline" onClick={cancel} disabled={mutation.isPending}>Cancelar</Button>
      </div>
    </form>
  );
}

function IncentiveSummaryCards({ offers }: { offers: Offer[] | null }) {
  const cards = incentiveSummaryCards(offers ? incentiveSummary(offers) : null);
  const rows = [
    { label: "Total", value: cards.total, icon: Percent, iconClass: "bg-violet-100 text-violet-600" },
    { label: "Para todos", value: cards.house, icon: Users, iconClass: "bg-emerald-100 text-emerald-600" },
    { label: "Individuais", value: cards.one, icon: User, iconClass: "bg-violet-100 text-violet-600" },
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

export function VenueSellerIncentives({ venueId, canManage }: { venueId: string; canManage: boolean }) {
  const client = useQueryClient();
  const api = venueMarketApi(venueId);
  const key = ["venue-seller-incentives", venueId];
  const [filter, setFilter] = useListFilterState("incentivos", {
    searchInput: "",
    searchTerm: "",
    reach: "all" as IncentiveReach,
    categoryId: "",
    page: 1,
  });
  const { searchInput, searchTerm, reach, categoryId } = filter;
  const [editor, setEditor] = useState<Offer | "new" | null>(null);
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api<OfferSettings>("/sellers/commission-settings", { signal }) });
  const retire = useMutation({
    mutationFn: (id: string) => api(`/sellers/incentives/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setFilter((current) => settleCommittedText(current, current.searchInput));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput, setFilter]);

  const settings = query.data;
  const offers = settings?.offers ?? [];
  const visible = settings ? visibleIncentives(offers, { searchTerm, reach, categoryId }) : [];
  const showCategoryFilter = (settings?.categories.length ?? 0) > 1;
  const showCategoryHint = Boolean(settings && showPublicCategoryChoiceHint(settings.categories.length, settings.publicCategoriesEnabled));

  function categoryName(offer: Offer) {
    return settings?.categories.find(({ id }) => id === offer.rentalCategoryId)?.name ?? "Categoria arquivada";
  }

  function sellerName(offer: Offer) {
    if (!offer.partnershipId) return "Todos os vendedores";
    return settings?.sellers.find(({ id }) => id === offer.partnershipId)?.sellerName || "Vendedor inativo";
  }

  return (
    <AnimatedFormSwitcher
      showForm={Boolean(editor) && canManage}
      list={
        <>
          <div className="mb-6 rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Buscar ofertas"
                  placeholder="Nome da oferta"
                  value={searchInput}
                  onChange={(event) => setFilter((current) => ({ ...current, searchInput: event.target.value }))}
                  className="h-10 rounded-full bg-white pl-9"
                />
              </div>
              <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
                Alcance
                <select
                  aria-label="Alcance"
                  className="bg-transparent pr-1 outline-none"
                  value={reach}
                  onChange={(event) => setFilter((current) => ({ ...current, reach: event.target.value as IncentiveReach }))}
                >
                  <option value="all">Todos</option>
                  <option value="house">Casa inteira</option>
                  <option value="one">Um vendedor</option>
                </select>
              </label>
              {showCategoryFilter && (
                <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
                  Categoria
                  <select
                    aria-label="Categoria"
                    className="max-w-48 bg-transparent pr-1 outline-none"
                    value={categoryId}
                    onChange={(event) => setFilter((current) => ({ ...current, categoryId: event.target.value }))}
                  >
                    <option value="">Todas</option>
                    {settings?.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
              )}
              {canManage && Boolean(settings?.categories.length) && <Button onClick={() => setEditor("new")}>Nova oferta</Button>}
            </div>
          </div>
          <IncentiveSummaryCards offers={settings ? offers : null} />
          <div className="mb-2 mt-4 text-sm text-muted-foreground">{incentiveCountLabel(settings ? visible.length : 0)}</div>
          {showCategoryHint && (
            <p className="mb-3 text-sm text-muted-foreground">
              Para exibir a escolha de categoria no link de orçamento, ligue <strong>Mostrar no formulário público</strong> em pelo menos duas categorias, em Metas e Preços.
            </p>
          )}
          {query.isError ? (
            <div role="alert" className="rounded-lg border p-4">
              <p>Não foi possível carregar as ofertas.</p>
              <Button variant="outline" className="mt-2" onClick={() => void query.refetch()}>Tentar novamente</Button>
            </div>
          ) : !settings ? (
            <div role="status" aria-busy="true" className="space-y-3">
              <span className="sr-only">Carregando ofertas…</span>
              {[0, 1, 2].map((item) => <Skeleton key={item} className="h-16 rounded-xl motion-reduce:animate-none" />)}
            </div>
          ) : offers.length === 0 ? (
            <p className="rounded-xl border bg-card p-5 text-muted-foreground">{incentiveEmptyCopy(settings.categories.length)}</p>
          ) : visible.length === 0 ? (
            <p className="rounded-xl border bg-card p-5 text-muted-foreground">Nenhuma oferta encontrada.</p>
          ) : (
            <Table aria-label="Ofertas de incentivo" className="rounded-md bg-white shadow-lg">
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Vínculo</TableHead>
                  <TableHead className="text-right">Comissão</TableHead>
                  <TableHead>Situação</TableHead>
                  {canManage && <TableHead className="text-right">Ações</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((offer) => (
                  <TableRow
                    key={offer.id}
                    className={canManage ? "cursor-pointer hover:bg-gray-50" : undefined}
                    onClick={canManage ? () => setEditor(offer) : undefined}
                  >
                    <TableCell className="font-medium">{offer.name}</TableCell>
                    <TableCell>{categoryName(offer)}</TableCell>
                    <TableCell>{sellerName(offer)}</TableCell>
                    <TableCell className="text-right tabular-nums">{sellerPercent(offer.rateBps)}</TableCell>
                    <TableCell>
                      <span className="inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Vigente</span>
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={retire.isPending}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (window.confirm(`Encerrar a oferta “${offer.name}”?`)) retire.mutate(offer.id);
                          }}
                        >
                          Encerrar oferta
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {retire.isError && <p role="alert" className="mt-3 text-sm text-destructive">{errorText(retire.error, "Não foi possível encerrar a oferta.")}</p>}
        </>
      }
      form={editor && canManage && settings ? (
        <div className="grid max-w-3xl gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{editor === "new" ? "Nova oferta" : "Editar oferta"}</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => setEditor(null)}>Voltar</Button>
          </div>
          <OfferForm
            key={editor === "new" ? "new" : editor.id}
            settings={settings}
            offer={editor === "new" ? undefined : editor}
            cancel={() => setEditor(null)}
            save={async (body) => {
              const path = editor === "new" ? "/sellers/incentives" : `/sellers/incentives/${encodeURIComponent(editor.id)}`;
              await api(path, { method: editor === "new" ? "POST" : "PUT", body });
              setEditor(null);
              await client.invalidateQueries({ queryKey: key });
            }}
          />
        </div>
      ) : null}
    />
  );
}

export type { SellerIncentives };

function acceptedLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function SellerStandardRates({ data }: { data: SellerIncentives }) {
  const card = "w-fit shadow-sm";
  return (
    <div className="flex flex-wrap gap-4">
      <SellerKpiCard className={card} label="Padrão geral" value={sellerPercent(data.generalRateBps)} icon={SELLER_RATE_ICON.icon} iconClass={SELLER_RATE_ICON.iconClass} />
      {data.standards.map((item) => (
        <SellerKpiCard key={item.id} className={card} label={item.name} value={sellerPercent(item.rateBps)} icon={SELLER_RATE_ICON.icon} iconClass={SELLER_RATE_ICON.iconClass} />
      ))}
    </div>
  );
}

export function SellerAvailableIncentives({
  offers, acceptingId, acceptErrorId, acceptError, onAccept,
}: {
  offers: SellerIncentives["offers"];
  acceptingId: string | null;
  acceptErrorId: string | null;
  acceptError: string | null;
  onAccept: (id: string) => void;
}) {
  const open = offers.filter((offer) => !offer.acceptedAt);
  return (
    <section>
      {!open.length ? <p className={`${sellerSection} py-8 text-center text-sm text-slate-500`}>Nenhum incentivo disponível neste momento</p> : (
        <ul className="grid gap-3">
          {open.map((offer) => {
            const lift = ((offer.rateBps - offer.standardRateBps) / 100).toLocaleString("pt-BR");
            const busy = acceptingId === offer.id;
            const label = offer.categoryName.trim().toLocaleLowerCase("pt-BR");
            return (
              <li key={offer.id} className="flex w-fit max-w-full flex-col gap-4 rounded-2xl border border-violet-200 bg-violet-100 px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-violet-400">{label ? `Oferta de ${label}` : "Oferta de comissão"}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <p className="text-2xl font-bold leading-none text-slate-900">{percent(offer.rateBps)} de comissão</p>
                    <span className="rounded-full bg-violet-200 px-2.5 py-0.5 text-xs font-medium text-violet-700">+{lift} pontos percentuais</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-500">{offerScope(offer)}</p>
                  {offer.confirmThrough && <p className="mt-1 text-sm text-slate-500">Confirmar reserva até {dateLabel(offer.confirmThrough)}</p>}
                </div>
                <div className="grid shrink-0 justify-items-start gap-2 sm:justify-items-end">
                  <Button className="w-fit rounded-full bg-violet-600 px-5 text-white hover:bg-violet-700" disabled={acceptingId !== null} aria-busy={busy || undefined} onClick={() => onAccept(offer.id)}>
                    {busy ? "Aceitando…" : "Aceitar oferta"}
                  </Button>
                  {acceptErrorId === offer.id && acceptError && <p role="alert" className="text-sm text-destructive">{acceptError}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const deadlineOptions = [
  { value: "", label: "Qualquer prazo" },
  { value: "soon", label: "Até 7 dias" },
  { value: "later", label: "Após 7 dias" },
  { value: "none", label: "Sem prazo" },
] as const;

export function SellerActiveIncentives({
  rows, asOf, filters, onFilters, onClear, history,
}: {
  rows: ActiveSellerIncentive[];
  asOf: string;
  filters: ActiveIncentiveFilters;
  onFilters: (filters: ActiveIncentiveFilters) => void;
  onClear: () => void;
  history: SellerIncentives["history"];
}) {
  const summary = activeIncentiveSummary(rows, asOf);
  const activeIds = new Set(rows.map((row) => row.id));
  const listed = listSellerIncentiveRows(rows, history);
  const visible = filterActiveIncentives(listed, asOf, filters);
  const filtered = Boolean(filters.q.trim() || filters.category || filters.deadline);
  const categories = Array.from(new Map(listed.map((row) => [row.rentalCategoryId, row.categoryName])).entries());
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SellerKpiCard label="Incentivos" value={String(summary.active)} icon={Gift} iconClass={SELLER_RATE_ICON.iconClass} />
        <SellerKpiCard label="Categorias com incentivo" value={String(summary.categories)} icon={SELLER_RATE_ICON.icon} iconClass={SELLER_RATE_ICON.iconClass} />
        <SellerKpiCard label="Vencem em até 7 dias" value={String(summary.expiring)} icon={SELLER_RATE_ICON.icon} iconClass={SELLER_RATE_ICON.iconClass} />
      </div>
      <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input aria-label="Busca" value={filters.q} maxLength={120} placeholder="Nome do incentivo" className="h-10 rounded-full bg-white pl-9"
              onChange={(event) => onFilters({ ...filters, q: event.target.value })} />
          </div>
          <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
            Categoria
            <select aria-label="Categoria" value={filters.category} className="bg-transparent pr-1 outline-none"
              onChange={(event) => onFilters({ ...filters, category: event.target.value })}>
              <option value="">Todas as categorias</option>
              {categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
            Vencimento
            <select aria-label="Vencimento" value={filters.deadline} className="bg-transparent pr-1 outline-none"
              onChange={(event) => onFilters({ ...filters, deadline: event.target.value as ActiveIncentiveFilters["deadline"] })}>
              {deadlineOptions.map((option) => <option key={option.value || "any"} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>
      </div>
      <section className={sellerSection}>
        {!visible.length ? (
          <div className="py-8 text-center text-sm text-slate-500">
            <p>{filtered ? "Nenhum incentivo neste recorte." : "Nenhum incentivo"}</p>
            {filtered && <Button type="button" variant="outline" className="mt-3" onClick={onClear}>Limpar filtros</Button>}
          </div>
        ) : (
          <Table aria-label="Incentivos aceitos">
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="text-right">Comissão</TableHead>
                <TableHead>Abrangência</TableHead>
                <TableHead>Prazo</TableHead>
                <TableHead>Aceite</TableHead>
                <TableHead>Situação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium text-slate-900">{item.name}</TableCell>
                  <TableCell>{item.categoryName || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{percent(item.rateBps)}</TableCell>
                  <TableCell>{offerScope(item)}</TableCell>
                  <TableCell>
                    {!item.confirmThrough && !item.eventThrough ? "Sem prazo definido" : (
                      <div className="grid gap-1">
                        {item.confirmThrough && <p>Confirmar até {dateLabel(item.confirmThrough)}</p>}
                        {item.eventThrough && <p>Eventos até {dateLabel(item.eventThrough)}</p>}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{acceptedLabel(item.acceptedAt)}</TableCell>
                  <TableCell>
                    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${activeIds.has(item.id) ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>
                      {activeIds.has(item.id) ? "Vigente" : "Não"}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}

export function SellerAcceptedIncentives({
  history, headingRef,
}: {
  history: SellerIncentives["history"];
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const rows = [...history].sort((left, right) => right.acceptedAt.localeCompare(left.acceptedAt));
  return (
    <section className={sellerSection}>
      <h2 ref={headingRef} tabIndex={-1} className={`${sellerSectionTitle} outline-none`}>Incentivos aceitos</h2>
      {!rows.length ? <p className="py-8 text-center text-sm text-slate-500">Nenhum incentivo aceito ainda</p> : (
        <ul className="mt-3 divide-y">
          {rows.map((offer) => (
            <li key={offer.id} className="grid gap-1 py-3 text-sm text-slate-600">
              <p className="font-medium text-slate-900">{offer.name}{offer.categoryName ? ` · ${offer.categoryName}` : ""} · {percent(offer.rateBps)}</p>
              <OfferDates offer={offer} />
              <WeekdayPills weekdays={offer.weekdays} />
              <p>Aceite em {acceptedLabel(offer.acceptedAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SellerIncentiveOffers({
  data, pending, failed, accepting, acceptErrorId, acceptError, onRetry, onAccept,
}: {
  data: SellerIncentives | null;
  pending: boolean;
  failed: boolean;
  accepting: boolean;
  acceptErrorId: string | null;
  acceptError: string | null;
  onRetry: () => void;
  onAccept: (id: string) => void;
}) {
  return (
    <div className="grid gap-6">
      {pending && (
        <SellerLoading label="Carregando taxas">
          <SellerKpiSkeletonGrid count={2} columns="xl:grid-cols-2" />
        </SellerLoading>
      )}
      {failed && <Button variant="outline" className="w-fit" onClick={onRetry}>Tentar de novo</Button>}
      {data && !failed && <>
        <SellerStandardRates data={data} />
        <SellerAvailableIncentives
          offers={data.offers}
          acceptingId={accepting ? acceptErrorId ?? data.offers.find((offer) => !offer.acceptedAt)?.id ?? null : null}
          acceptErrorId={acceptErrorId}
          acceptError={acceptError}
          onAccept={onAccept}
        />
        <SellerAcceptedIncentives history={data.history} />
      </>}
    </div>
  );
}

export function SellerIncentivesPanel({ venueId, onAccepted }: { venueId: string; onAccepted: () => void }) {
  const client = useQueryClient();
  const account = readSellerAccount();
  const api = vendorMarketApi(account?.session ?? "");
  const path = `/spaces/${encodeURIComponent(venueId)}/incentives`;
  const key = ["seller-incentives", account?.account.id, venueId];
  const query = useQuery({ queryKey: key, enabled: Boolean(account && venueId),
    queryFn: ({ signal }) => api<SellerIncentives>(path, { signal }) });
  const accept = useMutation({
    mutationFn: (id: string) => api(`${path}/${encodeURIComponent(id)}/accept`, { method: "POST" }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: key });
      onAccepted();
    },
  });
  if (!account) return null;
  return (
    <SellerIncentiveOffers
      data={query.data ?? null}
      pending={query.isPending}
      failed={query.isError}
      accepting={accept.isPending}
      acceptErrorId={accept.isError ? accept.variables ?? null : null}
      acceptError={accept.isError ? errorText(accept.error, "Não foi possível aceitar a oferta.") : null}
      onRetry={() => void query.refetch()}
      onAccept={(id) => accept.mutate(id)}
    />
  );
}
