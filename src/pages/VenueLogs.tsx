import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ClipboardList, Gift, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { DashboardLayout } from "@/components/DashboardLayout";
import { AuditLogFilters, auditRequestFilters, auditTimeZone } from "@/components/audit/AuditLogFilters";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/axios";
import { useUserStore } from "@/store/userStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";

const labels: Record<string, string> = {
  type: "Tipo", eventCategory: "Categoria do evento", rentalCategoryId: "Categoria de locação",
  trafficSource: "Origem comercial", guestNumber: "Convidados", startDate: "Início do evento",
  endDate: "Fim do evento", approved: "Aprovação", basePriceCents: "Preço base",
  totalAmountCents: "Total", discountBaseCents: "Base do desconto", discountPercent: "Desconto (%)",
  discountAmountCents: "Desconto (R$)", exemptGuestCount: "Convidados isentos",
  halfGuestCount: "Convidados pagando meia", extraHoursQty: "Horas extras cobradas",
  extraHourCourtesyQuantity: "Horas extras de cortesia", extraHourPriceCents: "Preço da hora extra",
  negotiatedExtraHourPriceCents: "Preço negociado da hora extra", services: "Serviços",
  courtesyQuantity: "Cortesias", quantity: "Quantidade", pricingType: "Unidade",
  halfQuantity: "Meias", unitPriceCents: "Preço unitário",
  negotiatedPrice: "Preço negociado",
  optionId: "Opção", draftRevision: "Versão do rascunho", publishedRevision: "Versão publicada",
  revisionId: "Revisão de serviços", pollStatus: "Situação da enquete", reason: "Motivo",
  permissions: "Permissões", role: "Função", taskStatus: "Situação da tarefa",
  priority: "Prioridade", assigneeId: "Responsável", archived: "Arquivada", due: "Prazo", operation: "Operação",
  proposalId: "Orçamento vinculado",
  optionAdjustments: "Ajustes das opções", optionPrices: "Valores publicados", manualSubtotalCents: "Subtotal negociado",
  amountCents: "Valor", expenseDate: "Data da despesa", expenseType: "Tipo da despesa",
  expenseCategory: "Categoria da despesa", recurring: "Recorrente", nameChanged: "Nome alterado", descriptionChanged: "Descrição alterada",
  hostname: "Domínio", domainStatus: "Situação do domínio",
};

const actions: Record<string, string> = {
  PROPOSAL_CREATED: "Criou o orçamento",
  PROPOSAL_UPDATED: "Alterou o orçamento",
  PROPOSAL_DELETED: "Excluiu o orçamento",
  OPTIONS_SAVED: "Salvou opções do orçamento",
  OPTIONS_PUBLISHED: "Publicou opções do orçamento",
  SERVICE_REVISION_PUBLISHED: "Publicou uma revisão de serviços",
  POLL_OPENED: "Abriu uma enquete",
  POLL_CLOSED: "Encerrou uma enquete",
  POLL_REOPENED: "Reabriu uma enquete",
  POLL_VOTED: "Registrou um voto",
  DISCOUNT_DENIED: "Tentou aplicar um desconto",
  COURTESY_DENIED: "Tentou conceder uma cortesia",
  ACCESS_GRANTED: "Concedeu acesso ao espaço",
  ACCESS_UPDATED: "Alterou o acesso ao espaço",
  ACCESS_REVOKED: "Revogou o acesso ao espaço",
  TASK_CREATED: "Criou uma tarefa",
  TASK_UPDATED: "Alterou uma tarefa",
  DATE_CREATED: "Adicionou uma data à agenda",
  DATE_UPDATED: "Alterou uma data da agenda",
  DATE_DELETED: "Removeu uma data da agenda",
  EXPENSE_CREATED: "Registrou uma despesa",
  EXPENSE_UPDATED: "Alterou uma despesa",
  EXPENSE_DELETED: "Excluiu uma despesa",
  DOMAIN_CONFIGURED: "Configurou o domínio",
  DOMAIN_REMOVED: "Removeu o domínio",
  DOCUMENTATION_FOLDER_CREATED: "Criou uma pasta",
  DOCUMENTATION_FILE_ADDED: "Adicionou um arquivo à Documentação",
  DOCUMENTATION_FOLDER_UPDATED: "Atualizou uma pasta",
  DOCUMENTATION_FILE_UPDATED: "Atualizou um arquivo da Documentação",
  DOCUMENTATION_FOLDER_TRASHED: "Moveu uma pasta para a lixeira",
  DOCUMENTATION_FILE_TRASHED: "Moveu um arquivo para a lixeira",
  DOCUMENTATION_RESTORED: "Restaurou um item da Documentação",
};
const categories = { COMMERCIAL: "Ajustes comerciais", PROPOSALS: "Orçamentos", ACCESS: "Acessos", TASKS: "Tarefas", AGENDA: "Agenda", EXPENSES: "Despesas", CHANNELS: "Canais públicos", DOCUMENTATION: "Documentação" };
const origins = { PANEL: "Painel", PUBLIC_LINK: "Link público", ORGANIZATION: "Organização" };
const results = { APPLIED: "Efetivado", DENIED: "Negado" };
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: auditTimeZone });
const number = new Intl.NumberFormat("pt-BR");

type AuditValue = string | boolean | number | null | Array<Record<string, string | boolean | number | null>>;
type AuditEntry = {
  id: string; occurredAt: string; actorLabel: string; resourceId: string; action: string;
  resourceType: string;
  category: keyof typeof categories; origin: keyof typeof origins; result: keyof typeof results;
  changes: { field: string; before: AuditValue; after: AuditValue }[];
};
type AuditSummary = { total: number; discountsAndCourtesies: number; otherCommercial: number; denied: number };
type AuditPage = {
  enabled: boolean;
  items: AuditEntry[];
  nextCursor: string | null;
  nextPageToken?: string | null;
  currentPageToken?: string;
  summary?: AuditSummary;
};
type PagePosition = { pageToken?: string; cursor?: string };
const summaryCards = [
  { key: "total", label: "Registros", Icon: ClipboardList, color: "bg-sky-100 text-sky-700" },
  { key: "discountsAndCourtesies", label: "Descontos e cortesias", Icon: Gift, color: "bg-emerald-100 text-emerald-700" },
  { key: "otherCommercial", label: "Outros ajustes comerciais", Icon: SlidersHorizontal, color: "bg-violet-100 text-violet-700" },
  { key: "denied", label: "Tentativas negadas", Icon: ShieldAlert, color: "bg-amber-100 text-amber-800" },
] as const;
const resourceTypes: Record<string, string> = {
  PROPOSAL: "Orçamento", MEMBER: "Usuário", TASK: "Tarefa", DATE_EVENT: "Data da agenda",
  EXPENSE: "Despesa", DOMAIN: "Domínio", VENUE: "Espaço", DOCUMENTATION: "Documentação",
};

function valueText(field: string, value: Exclude<AuditValue, unknown[]>) {
  if (value === null) return "—";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "number" && field.endsWith("Cents")) return currency.format(value / 100);
  if (typeof value === "number" && field === "discountPercent") return `${value.toLocaleString("pt-BR")}%`;
  if (typeof value === "string" && (field === "startDate" || field === "endDate")) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(value);
    if (match) return `${match[3]}/${match[2]}/${match[1]} às ${match[4]}`;
  }
  return String(value);
}

function AuditValueView({ field, value }: { field: string; value: AuditValue }) {
  if (!Array.isArray(value)) return <>{valueText(field, value)}</>;
  if (value.length === 0) return <>Sem serviços</>;
  return <ul className="space-y-2">
    {value.map(({ serviceId, optionId, ...details }) => (
      <li key={String(serviceId ?? optionId)} className="rounded-md border p-2">
        <div className="break-all font-medium">{serviceId ? `Serviço ${serviceId}` : `Opção ${optionId}`}</div>
        {Object.entries(details).map(([name, detail]) => (
          <div key={name}>{labels[name] ?? name} · {valueText(name, detail)}</div>
        ))}
      </li>
    ))}
  </ul>;
}

function AuditSummaryCards({ summary, loading }: { summary?: AuditSummary; loading: boolean }) {
  return <dl className="grid min-w-0 grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
    {summaryCards.map(({ key, label, Icon, color }) => (
      <div key={key} className="flex min-w-0 flex-col gap-1 rounded-2xl border bg-white p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-xl sm:size-10 ${color}`}><Icon className="size-4 sm:size-5" aria-hidden /></span>
        <div className="min-w-0">
          <dt className="text-xs leading-tight text-muted-foreground sm:text-sm">{label}</dt>
          <dd className="mt-1 text-xl font-semibold leading-tight tabular-nums sm:text-2xl">
            {loading ? <Skeleton className="h-6 w-12" /> : summary ? number.format(summary[key]) : <span aria-label="Indicador indisponível">—</span>}
          </dd>
        </div>
      </div>
    ))}
  </dl>;
}

function Outcome({ result }: Pick<AuditEntry, "result">) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${result === "DENIED" ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`}>
    {results[result] ?? result}
  </span>;
}

const columns = ["Data e hora", "Quem", "Ação", "Área", "Item", "Canal", "Resultado", "Detalhes"];

function ItemReference({ item }: { item: AuditEntry }) {
  if (item.category === "DOCUMENTATION") {
    return <span className="block min-w-0">{resourceTypes[item.resourceType] ?? item.resourceType}</span>;
  }
  return <span className="block min-w-0">
    {resourceTypes[item.resourceType] ?? item.resourceType}
    <span title={item.resourceId} className="block max-w-32 truncate text-xs text-muted-foreground">{item.resourceId}</span>
  </span>;
}

function AuditLogList({ items, loading, onOpen }: {
  items: AuditEntry[]; loading: boolean; onOpen: (id: string, trigger: HTMLButtonElement) => void;
}) {
  const placeholders = Array.from({ length: 4 }, (_, index) => index);
  return <>
    <div className="hidden min-w-0 rounded-xl border bg-white lg:block">
      <Table aria-label="Registros de auditoria">
        <TableHeader><TableRow>{columns.map((column) => <TableHead key={column} className="whitespace-nowrap">{column}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {loading ? placeholders.map((index) => <TableRow key={index}>{columns.map((column) => (
            <TableCell key={column}><Skeleton className="h-4 w-14" /></TableCell>
          ))}</TableRow>) : items.map((item) => <TableRow key={item.id}>
            <TableCell className="whitespace-nowrap tabular-nums">{dateTime.format(new Date(item.occurredAt))}</TableCell>
            <TableCell className="max-w-36 break-words">{item.actorLabel}</TableCell>
            <TableCell className="font-medium">{actions[item.action] ?? item.action}</TableCell>
            <TableCell>{categories[item.category] ?? item.category}</TableCell>
            <TableCell><ItemReference item={item} /></TableCell>
            <TableCell>{origins[item.origin] ?? item.origin}</TableCell>
            <TableCell><Outcome result={item.result} /></TableCell>
            <TableCell><Button type="button" variant="ghost" size="sm" aria-label={`Ver detalhes de ${actions[item.action] ?? item.action}`} onClick={(event) => onOpen(item.id, event.currentTarget)}>Ver</Button></TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </div>
    <ul aria-label="Registros de auditoria" className="min-w-0 divide-y rounded-xl border bg-white lg:hidden">
      {loading ? placeholders.map((index) => <li className="space-y-2 p-3" key={index}><Skeleton className="h-4 w-3/5" /><Skeleton className="h-3 w-2/5" /></li>)
        : items.map((item) => <li key={item.id}>
          <button type="button" className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" onClick={(event) => onOpen(item.id, event.currentTarget)}>
            <span className="min-w-0 break-words text-sm font-medium">{actions[item.action] ?? item.action}</span>
            <span><Outcome result={item.result} /></span>
            <span className="min-w-0 break-words text-xs text-muted-foreground">{item.actorLabel}</span>
            <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{dateTime.format(new Date(item.occurredAt))}</span>
          </button>
        </li>)}
    </ul>
  </>;
}

function isAccessError(error: unknown) {
  return isAxiosError(error) && [401, 403].includes(error.response?.status);
}

function SectionMessage({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">{children}</div>;
}

function AuditLogView({ venueId, scopeKey, filters, onFilters }: {
  venueId: string; scopeKey: string; filters: URLSearchParams; onFilters: (value: URLSearchParams) => void;
}) {
  const path = `/venue/${encodeURIComponent(venueId)}/audit-events`;
  const [positions, setPositions] = useState<PagePosition[]>([{}]);
  const [selected, setSelected] = useState<string>();
  const opener = useRef<HTMLButtonElement | null>(null);
  const filterKey = filters.toString();
  const position = positions[positions.length - 1];
  const query = useQuery({
    queryKey: ["venue-audit", scopeKey, venueId, filterKey, position],
    queryFn: async ({ signal }) => {
      const params = auditRequestFilters(filters);
      params.set("includeSummary", "1");
      if (position.pageToken) params.set("pageToken", position.pageToken);
      if (position.cursor) params.set("cursor", position.cursor);
      return (await api.get<AuditPage>(path, { params, signal })).data;
    },
    retry: false,
    gcTime: 0,
  });
  const detail = useQuery({
    queryKey: ["venue-audit-detail", scopeKey, venueId, selected],
    enabled: Boolean(selected) && !query.isError,
    queryFn: async ({ signal }) => (await api.get<AuditEntry & { resourceHref?: string | null }>(`${path}/${encodeURIComponent(selected ?? "")}`, { signal })).data,
    retry: false,
    gcTime: 0,
  });

  const detailDenied = isAccessError(detail.error) || isAccessError(query.error);
  useEffect(() => {
    if (selected && detailDenied) {
      setSelected(undefined);
      if (!query.isError) void query.refetch();
    }
  }, [detailDenied, query.isError, query.refetch, selected]);
  const page = query.isError || detailDenied ? undefined : query.data;
  const filtered = [...filters.keys()].some((key) => !["from", "until", "fromDay", "untilDay"].includes(key));
  const loading = query.isPending;
  const hasMore = Boolean(page?.nextPageToken || page?.nextCursor);

  function nextPage() {
    if (!page || !hasMore) return;
    const next = page.nextPageToken ? { pageToken: page.nextPageToken } : { cursor: page.nextCursor ?? undefined };
    setPositions((current) => [
      ...current.slice(0, -1), page.currentPageToken ? { pageToken: page.currentPageToken } : position, next,
    ]);
  }

  function openDetail(id: string, trigger: HTMLButtonElement) {
    opener.current = trigger;
    setSelected(id);
  }

  return <div className="min-w-0 space-y-4">
    <AuditLogFilters path={path} scopeKey={scopeKey} query={filters} categories={categories} actions={actions} origins={origins} results={results} onChange={(next) => {
      setPositions([{}]);
      setSelected(undefined);
      onFilters(next);
    }} />
    {detailDenied ? <SectionMessage><p role="alert">Você não tem acesso ao histórico deste espaço.</p></SectionMessage>
      : query.isError ? <SectionMessage>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ErrorFeedback error={query.error} fallback="Não foi possível carregar os registros." />
          <Button size="sm" variant="outline" onClick={() => {
            if (positions.length > 1 && isAxiosError(query.error) && query.error.response?.status === 404) setPositions([{}]);
            else void query.refetch();
          }}>Tentar de novo</Button>
        </div>
      </SectionMessage>
      : page?.enabled === false ? <SectionMessage>O histórico ainda não está ativo neste espaço.</SectionMessage>
      : <>
        <AuditSummaryCards summary={page?.summary} loading={loading} />
        <section aria-label="Lista de logs" aria-busy={loading} className="min-w-0 space-y-2">
          <div className="text-sm text-muted-foreground" aria-live="polite">
            {loading ? <><span className="sr-only">Carregando histórico…</span><Skeleton className="h-4 w-28" /></>
              : page?.summary ? `${number.format(page.summary.total)} ${page.summary.total === 1 ? "registro" : "registros"}` : "Total indisponível"}
          </div>
          {loading || page?.items.length ? <AuditLogList items={page?.items ?? []} loading={loading} onOpen={openDetail} />
            : <SectionMessage>{filtered ? "Nenhum registro corresponde aos filtros aplicados." : "Nenhum registro neste período."}</SectionMessage>}
        </section>
        {(positions.length > 1 || hasMore) && <nav aria-label="Paginação de logs" className="flex flex-wrap items-center justify-end gap-2">
          {positions.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => setPositions((all) => all.slice(0, 1))}>Início</Button>}
          <Button type="button" size="sm" variant="outline" disabled={positions.length === 1 || loading} onClick={() => setPositions((all) => all.slice(0, -1))}><ChevronLeft className="size-4" /> Anterior</Button>
          <Button type="button" size="sm" variant="outline" disabled={!hasMore || loading} onClick={nextPage}>Próxima <ChevronRight className="size-4" /></Button>
        </nav>}
      </>}
    <Dialog open={Boolean(selected) && !detailDenied && !query.isError} onOpenChange={(open) => { if (!open) setSelected(undefined); }}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-xl p-4 sm:p-6" onCloseAutoFocus={(event) => {
        event.preventDefault();
        opener.current?.focus();
      }}>
        <DialogTitle>Detalhes do registro</DialogTitle>
        <DialogDescription className="sr-only">Compare os valores registrados antes e depois da ação.</DialogDescription>
        {detail.isPending || detail.isFetching ? <Skeleton role="status" aria-label="Carregando detalhes" className="h-24 w-full" />
          : detail.isError ? <ErrorFeedback error={detail.error} fallback="Não foi possível abrir o detalhe do registro." onRetry={() => void detail.refetch()} />
          : detail.data && <div className="min-w-0 space-y-3">
            <div className="min-w-0 space-y-1 text-sm">
              <p className="font-medium">{actions[detail.data.action] ?? detail.data.action} · {detail.data.actorLabel}</p>
              <p className="text-muted-foreground">{dateTime.format(new Date(detail.data.occurredAt))} · {origins[detail.data.origin] ?? detail.data.origin} · <Outcome result={detail.data.result} /></p>
              {detail.data.category !== "DOCUMENTATION" && <p className="break-all">{resourceTypes[detail.data.resourceType] ?? detail.data.resourceType} · {detail.data.resourceHref
                ? <Link className="underline" to={detail.data.resourceHref}>{detail.data.resourceId}</Link> : detail.data.resourceId}</p>}
            </div>
            <dl className="divide-y rounded-xl border px-3">
              {detail.data.changes.map(({ field, before, after }) => <div key={field} className="grid min-w-0 grid-cols-2 gap-2 py-3 text-sm">
                <dt className="col-span-2 font-medium">{labels[field] ?? field}</dt>
                <dd className="min-w-0 break-words"><span className="block text-xs font-medium text-muted-foreground">Antes</span><AuditValueView field={field} value={before} /></dd>
                <dd className="min-w-0 break-words"><span className="block text-xs font-medium text-muted-foreground">Depois</span><AuditValueView field={field} value={after} /></dd>
              </div>)}
            </dl>
          </div>}
      </DialogContent>
    </Dialog>
  </div>;
}

export default function VenueLogs() {
  const { id: venueId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const userId = useUserStore((state) => state.user?.id);
  const membership = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const filters = auditRequestFilters(params);
  const scopeKey = JSON.stringify([userId, membership?.venueId, membership?.permissions]);
  return <DashboardLayout title="Logs">
    {venueId && userId && <AuditLogView key={JSON.stringify([scopeKey, venueId, filters.toString()])} venueId={venueId} scopeKey={scopeKey} filters={filters} onFilters={setParams} />}
  </DashboardLayout>;
}
