import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/axios";
import { proposalTypeWithCategoryLabel } from "@/lib/event-category";
import { scheduleOpportunityKey } from "@/lib/query-client";
import { firstOpportunityPage, type OpportunityPagination, type OpportunitySelection } from "@/lib/venue-schedule";
import { wallClockDateBr, wallClockTime } from "@/lib/wall-clock-datetime";

type Opportunity = {
  proposalId: string;
  requestedStart: string;
  requestedEnd: string;
  eventCategory: string | null;
  type: string;
  guestNumber: number;
  amountCents: number | null;
  reasonCodes: string[];
  reviewCodes: string[];
};

type OpportunityPage = { items: Opportunity[]; nextCursor: string | null; availability: "free" | "unavailable" };
type OpportunityMode = "exact" | "nearby";

const reasonLabels: Record<string, string> = {
  RECENT_VISIT: "Visitou recentemente",
  PAST_VISIT: "Já visitou o espaço",
  KNOWS_VENUE: "Já conhece o espaço",
  RECENT_REQUEST: "Pedido recente",
  PRICE_FIT: "Valor próximo da referência",
};

const reviewLabels: Record<string, string> = {
  CONFIRM_FLEXIBILITY: "Confirmar nova data",
  CHECK_PRICE: "Revise a cotação",
  CHECK_HOURS: "Confira o horário de operação",
  CHECK_OPTIONS: "Confira a composição vigente",
};

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function ScheduleOpportunitiesPanel({ userId, venueId, selection, onChange }: {
  userId: string;
  venueId: string;
  selection: OpportunitySelection;
  onChange: (value: OpportunitySelection) => void;
}) {
  const { date, revision, exact, nearby } = selection;
  const toggleId = useId();
  const nearbyHeadingId = useId();
  const exactQuery = useOpportunityPage(userId, venueId, date, revision, "exact", exact);
  const unavailable = exactQuery.data?.availability === "unavailable";
  const nearbyQuery = useOpportunityPage(userId, venueId, date, revision, "nearby", unavailable ? undefined : nearby);

  if (unavailable) return <p role="status">Esta data não está mais disponível.</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 border-b pb-3">
        <Label htmlFor={toggleId} className="cursor-pointer leading-snug">Incluir orçamentos de datas próximas</Label>
        <Switch id={toggleId} checked={Boolean(nearby)} onCheckedChange={(checked) => {
          onChange({ ...selection, nearby: checked ? firstOpportunityPage() : undefined });
        }} />
      </div>
      <OpportunityList mode="exact" pagination={exact} query={exactQuery}
        onChange={(page) => onChange({ ...selection, exact: page })} />
      {nearby && (
        <section aria-labelledby={nearbyHeadingId} className="space-y-2 border-t pt-4">
          <h3 id={nearbyHeadingId} className="text-sm font-semibold">Datas próximas</h3>
          <OpportunityList mode="nearby" pagination={nearby} query={nearbyQuery}
            onChange={(page) => onChange({ ...selection, nearby: page })} />
        </section>
      )}
    </div>
  );
}

function useOpportunityPage(
  userId: string, venueId: string, date: string, revision: number, mode: OpportunityMode, pagination?: OpportunityPagination,
) {
  const cursor = pagination ? pagination.cursors[pagination.cursors.length - 1] : null;
  return useQuery({
    queryKey: [scheduleOpportunityKey, userId, venueId, date, mode, cursor, revision],
    queryFn: async ({ signal }) => {
      const response = await api.get<{ data: OpportunityPage }>(`/venue/${venueId}/schedule/opportunities`, {
        params: { date, mode, cursor: cursor ?? undefined }, signal,
      });
      return response.data.data;
    },
    enabled: Boolean(pagination),
    retry: false,
    staleTime: 30_000,
    gcTime: 120_000,
    refetchOnWindowFocus: false,
  });
}

function OpportunityList({ mode, pagination, query, onChange }: {
  mode: OpportunityMode;
  pagination: OpportunityPagination;
  query: ReturnType<typeof useOpportunityPage>;
  onChange: (page: OpportunityPagination) => void;
}) {
  const { cursors, shown } = pagination;
  const page = cursors.length;
  const status = isAxiosError(query.error) ? query.error.response?.status : undefined;
  if (query.isPending) {
    return (
      <div role="status">
        <span className="sr-only">Carregando orçamentos…</span>
        <ul aria-hidden="true" className="divide-y divide-border">
          {Array.from({ length: 5 }, (_, index) => (
            <li key={index} className="grid gap-y-1 px-3 py-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
                <Skeleton className="h-5 w-4/5 motion-reduce:animate-none" />
                <Skeleton className="h-5 w-16 motion-reduce:animate-none" />
              </div>
              <Skeleton className="h-4 w-1/2 motion-reduce:animate-none" />
              <Skeleton className="h-4 w-1/3 motion-reduce:animate-none" />
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (query.isError) {
    if (status === 401 || status === 403 || status === 404) return <p role="alert">Você não tem acesso aos orçamentos deste espaço.</p>;
    if ((status === 400 || status === 409) && page > 1) {
      return <div className="space-y-3" role="alert">
        <p>A lista mudou. Volte para a primeira página.</p>
        <Button variant="outline" onClick={() => onChange(firstOpportunityPage())}>Voltar ao início</Button>
      </div>;
    }
    return <div className="space-y-3" role="alert">
      <p>Não foi possível consultar os orçamentos.</p>
      <Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
    </div>;
  }
  if (query.data.availability === "unavailable") return <p role="status">Esta data não está mais disponível.</p>;

  const seen = new Set(shown.flat());
  const items = query.data.items.filter((item) => !seen.has(item.proposalId));
  const nextCursor = query.data.nextCursor;
  return (
    <div className="space-y-3">
      {items.length === 0 && (
        <p role="status">{page > 1 ? "Nenhum novo orçamento nesta página."
          : mode === "exact" ? "Nenhum orçamento disponível para este dia." : "Nenhum orçamento disponível em datas próximas."}</p>
      )}
      <ul className="divide-y divide-border">
        {items.map((item) => {
          const start = wallClockDateBr(item.requestedStart);
          const end = wallClockDateBr(item.requestedEnd);
          const reasons = item.reasonCodes.map((code) => reasonLabels[code]).filter(Boolean).join(" · ");
          const reviews = item.reviewCodes.filter((code) => reviewLabels[code]);
          return (
            <li key={item.proposalId}>
              <Link to={`/proposal/${item.proposalId}`} target="_blank" rel="noopener noreferrer" className="grid gap-y-1 rounded-md px-3 py-3 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 font-medium">
                  <span className="break-words">{proposalTypeWithCategoryLabel(item.type, item.eventCategory)}</span>
                  <span className="text-right tabular-nums">{item.amountCents === null ? "Valor a revisar" : currency.format(item.amountCents / 100)}</span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {start.slice(0, 5)} {wallClockTime(item.requestedStart)}–{end !== start ? end.slice(0, 5) + " " : ""}{wallClockTime(item.requestedEnd)}
                  {" · "}{item.guestNumber} {item.guestNumber === 1 ? "convidado" : "convidados"}
                </span>
                {reasons && <span className="text-xs text-muted-foreground">{reasons}</span>}
                {reviews.length > 0 && (
                  <span className="flex flex-wrap gap-x-2 gap-y-1 text-xs font-medium">
                    {reviews.map((code) => (
                      <span key={code} className="rounded-full bg-muted px-2 py-0.5">{reviewLabels[code]}</span>
                    ))}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {(page > 1 || nextCursor) && (
        <nav className="flex items-center justify-between gap-2" aria-label={mode === "exact" ? "Páginas de orçamentos do dia" : "Páginas de orçamentos de datas próximas"}>
          <Button variant="outline" size="sm" disabled={page === 1 || query.isFetching} onClick={() => onChange({
            cursors: cursors.slice(0, -1), shown: shown.slice(0, -1),
          })}><ChevronLeft aria-hidden className="size-4" /> Anterior</Button>
          <span className="text-sm tabular-nums" aria-live="polite">Página {page}</span>
          <Button variant="outline" size="sm" disabled={!nextCursor || query.isFetching} onClick={() => {
            if (nextCursor) onChange({ cursors: [...cursors, nextCursor], shown: [...shown, items.map((item) => item.proposalId)] });
          }}>Próxima <ChevronRight aria-hidden className="size-4" /></Button>
        </nav>
      )}
    </div>
  );
}
