import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { eventPendencyCopy, eventPendencyId, isPendencyAccessError, pendencyCountLabel, useEventPendencies, type EventPendency } from "@/lib/event-pendencies";
import { wallClockDateTimeBr } from "@/lib/wall-clock-datetime";

function actionFor(item: EventPendency, proposalId: string, dateEventId: string, permissions: Set<string>) {
  const path = `/proposal/${encodeURIComponent(proposalId)}`;
  switch (item.kind) {
    case "GUEST_LIST_EMPTY":
    case "GUEST_LIST_INCOMPLETE":
      return { to: `${path}/attendance-list?tab=guests`, label: "Convidados" };
    case "WORKERS_MISSING":
      return { to: `${path}/attendance-list?tab=workers`, label: "Colaboradores" };
    case "SCHEDULE_MISSING":
      return { to: `${path}/schedule`, label: "Programação" };
    case "SIGNED_CONTRACT_MISSING":
      return { to: `${path}/documents`, label: "Documentos" };
    case "PAYMENT_MISSING":
    case "PAYMENT_BALANCE_DUE":
      return { to: `${path}/payment`, label: "Pagamentos" };
    case "SERVICE_TEAM_MISSING":
      return {
        to: `${path}/preparacao/${encodeURIComponent(item.serviceId)}?dateEventId=${encodeURIComponent(dateEventId)}`,
        label: permissions.has("EDIT_VENUE_PROPOSALS") ? "Selecionar equipe" : "Ver equipe",
      };
  }
}

export function EventPendenciesCard({ venueId, proposalId, dateEventId, permissions }: {
  venueId: string;
  proposalId: string;
  dateEventId?: string;
  permissions: Set<string>;
}) {
  const query = useEventPendencies(venueId, { proposalId, dateEventId });
  if (isPendencyAccessError(query.error)) return null;
  if (query.isError) return <ErrorFeedback error={query.error} fallback="Não foi possível carregar as pendências do evento." onRetry={() => void query.refetch()} />;
  const dates = query.data?.dates;
  if (!dates?.length) return null;
  const count = dates.reduce((total, date) => total + date.items.length, 0);
  return <Card className="mb-3 rounded-xl border-amber-300 bg-amber-50 shadow-none dark:border-amber-900 dark:bg-amber-950/30">
    <CardHeader className="px-4 pb-2 pt-3">
      <CardTitle className="flex flex-wrap items-center gap-2 text-base text-amber-950 dark:text-amber-100">
        Pendências do evento
        <Badge variant="secondary" className="px-2 py-0 text-indigo-700 dark:text-indigo-300" aria-label={pendencyCountLabel(count)}>
          {count}
        </Badge>
      </CardTitle>
    </CardHeader>
    <CardContent className="space-y-3 px-4 pb-1" aria-live="polite">
      {dates.map(date => <section key={date.dateEventId}>
        <h4 className={dates.length > 1 ? "mb-1 flex flex-wrap items-center gap-2 text-sm font-semibold" : "sr-only"}>
          {wallClockDateTimeBr(date.startDate)}
          {dates.length > 1 && <span className="text-xs font-normal">{pendencyCountLabel(date.items.length)}</span>}
        </h4>
        <ul className="divide-y divide-amber-200 border-t border-amber-200 dark:divide-amber-900 dark:border-amber-900">
          {date.items.map(item => {
            const copy = eventPendencyCopy(item);
            const action = actionFor(item, proposalId, date.dateEventId, permissions);
            return <li key={eventPendencyId(item)} className="flex flex-wrap items-center justify-between gap-x-4 py-1 text-sm">
              <div className="min-w-0 break-words"><p>{copy.title}</p>{copy.detail && <p className="text-xs text-amber-900 dark:text-amber-200">{copy.detail}</p>}</div>
              <Link to={action.to} className="ml-auto inline-flex min-h-7 shrink-0 items-center gap-1 font-medium text-indigo-700 underline-offset-4 hover:underline focus-visible:underline dark:text-indigo-300">
                {action.label}<ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </li>;
          })}
        </ul>
      </section>)}
    </CardContent>
  </Card>;
}
