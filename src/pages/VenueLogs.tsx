import { useQuery } from "@tanstack/react-query";
import { FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/axios";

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
};
const categories = { COMMERCIAL: "Ajustes comerciais", PROPOSALS: "Orçamentos", ACCESS: "Acessos", TASKS: "Tarefas", AGENDA: "Agenda", EXPENSES: "Despesas", CHANNELS: "Canais públicos" };
const origins = { PANEL: "Painel", PUBLIC_LINK: "Link público", ORGANIZATION: "Organização" };
const results = { APPLIED: "Efetivado", DENIED: "Negado" };
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

type AuditValue = string | boolean | number | null | Array<Record<string, string | boolean | number | null>>;
type AuditEntry = {
  id: string; occurredAt: string; actorLabel: string; resourceId: string; action: string;
  resourceType: string;
  category: keyof typeof categories; origin: keyof typeof origins; result: keyof typeof results;
  changes: { field: string; before: AuditValue; after: AuditValue }[];
};
type AuditPage = { enabled: boolean; items: AuditEntry[]; nextCursor: string | null };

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

function FilterSelect({ name, label, values, query }: {
  name: string; label: string; values: Record<string, string>; query: URLSearchParams;
}) {
  return <label className="grid gap-1 text-sm font-medium">
    {label}
    <select name={name} defaultValue={query.get(name) ?? ""} className="h-10 rounded-md border bg-background px-3">
      <option value="">Todos</option>
      {Object.entries(values).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

export default function VenueLogs() {
  const { id: venueId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const queryKey = params.toString();
  const query = useQuery({
    queryKey: ["venue-audit", venueId, queryKey],
    enabled: Boolean(venueId),
    queryFn: async ({ signal }) => {
      const filter = new URLSearchParams(queryKey);
      for (const field of ["from", "until"]) {
        const day = filter.get(field);
        if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
          const timestamp = new Date(`${day}T00:00:00`);
          if (field === "until") timestamp.setDate(timestamp.getDate() + 1);
          filter.set(field, timestamp.toISOString());
        }
      }
      const response = await api.get<AuditPage>(`/venue/${encodeURIComponent(venueId)}/audit-events`, { params: filter, signal });
      return response.data;
    },
  });

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) next.set(key, value.trim());
    }
    setParams(next);
  }

  return <DashboardLayout title="Logs">
    <div className="space-y-5">
      <form key={queryKey} onSubmit={applyFilters} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-1 text-sm font-medium">Referência do orçamento<Input name="resourceId" defaultValue={params.get("resourceId") ?? ""} /></label>
        <FilterSelect name="category" label="Área" values={categories} query={params} />
        <FilterSelect name="action" label="Ação" values={actions} query={params} />
        <FilterSelect name="origin" label="Canal" values={origins} query={params} />
        <label className="grid gap-1 text-sm font-medium">ID do usuário<Input name="actorId" defaultValue={params.get("actorId") ?? ""} /></label>
        <FilterSelect name="result" label="Resultado" values={results} query={params} />
        <label className="grid gap-1 text-sm font-medium">De<Input type="date" name="from" defaultValue={params.get("from") ?? ""} /></label>
        <label className="grid gap-1 text-sm font-medium">Até<Input type="date" name="until" defaultValue={params.get("until") ?? ""} /></label>
        <div className="flex items-end gap-2"><Button type="submit">Filtrar</Button><Button type="button" variant="ghost" onClick={() => setParams({})}>Limpar</Button></div>
      </form>
      {query.isPending && <p role="status">Carregando histórico…</p>}
      {query.isError && <div role="alert" className="flex flex-wrap items-center gap-3">
        <p>Não foi possível consultar o histórico. Confira o período e as permissões do espaço.</p>
        <Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
      </div>}
      {query.data && !query.data.enabled && <p>O histórico ainda não está ativo neste espaço.</p>}
      {query.data?.enabled && query.data.items.length === 0 && <p>Nenhum registro encontrado neste período.</p>}
      {query.data?.items.length ? <ol className="space-y-3">
        {query.data.items.map((entry) => <li key={entry.id}>
          <details className="rounded-lg border bg-card p-4">
            <summary className="cursor-pointer">
              <span className="font-semibold">{entry.actorLabel} · {actions[entry.action] ?? entry.action}</span>
              <span className="block text-sm text-muted-foreground">
                {dateTime.format(new Date(entry.occurredAt))} · {categories[entry.category]} · {origins[entry.origin]} · {results[entry.result]}
              </span>
            </summary>
            {entry.resourceType === "PROPOSAL" && <p className="my-3 break-all text-sm">Orçamento {entry.action === "PROPOSAL_DELETED"
              ? entry.resourceId
              : <Link className="underline" to={`/proposal/${entry.resourceId}`}>{entry.resourceId}</Link>}
            </p>}
            {entry.resourceType === "MEMBER" && <p className="my-3 break-all text-sm">Usuário afetado · {entry.resourceId}</p>}
            {entry.resourceType === "TASK" && <p className="my-3 break-all text-sm">Tarefa · {entry.resourceId}</p>}
            <dl className="divide-y">
              {entry.changes.map(({ field, before, after }) => <div key={field} className="grid gap-2 py-2 text-sm sm:grid-cols-3">
                <dt className="font-medium">{labels[field] ?? field}</dt>
                <dd><span className="font-medium text-muted-foreground">Antes </span><AuditValueView field={field} value={before} /></dd>
                <dd><span className="font-medium text-muted-foreground">Depois </span><AuditValueView field={field} value={after} /></dd>
              </div>)}
            </dl>
          </details>
        </li>)}
      </ol> : null}
      <div className="flex gap-2">
        {params.has("cursor") && <Button variant="outline" onClick={() => setParams((current) => {
          const next = new URLSearchParams(current); next.delete("cursor"); return next;
        })}>Voltar ao início</Button>}
        {query.data?.nextCursor && <Button variant="outline" onClick={() => setParams((current) => {
          const next = new URLSearchParams(current); next.set("cursor", query.data.nextCursor!); return next;
        })}>Próxima página</Button>}
      </div>
    </div>
  </DashboardLayout>;
}
