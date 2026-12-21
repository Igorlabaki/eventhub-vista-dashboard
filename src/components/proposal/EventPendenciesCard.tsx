import { ArrowRight, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { eventPendencyCopy, eventPendencyId, isPendencyAccessError, pendencyCountLabel, useEventPendencies, type EventPendency } from "@/lib/event-pendencies";
import { wallClockDateTimeBr } from "@/lib/wall-clock-datetime";

function actionFor(item: EventPendency, proposalId: string, dateEventId: string, permissions: Set<string>) {
  const path = `/proposal/${encodeURIComponent(proposalId)}`;
  switch (item.kind) {
    case "GUEST_LIST_EMPTY":
    case "GUEST_LIST_INCOMPLETE":
      return { to: `${path}/attendance-list?tab=guests`, label: "Abrir lista de convidados" };
    case "WORKERS_MISSING":
      return { to: `${path}/attendance-list?tab=workers`, label: "Abrir colaboradores" };
    case "SCHEDULE_MISSING":
      return { to: `${path}/schedule`, label: "Abrir programação" };
    case "SIGNED_CONTRACT_MISSING":
      return { to: `${path}/documents`, label: "Abrir documentos" };
    case "PAYMENT_MISSING":
    case "PAYMENT_BALANCE_DUE":
      return { to: `${path}/payment`, label: "Abrir pagamentos" };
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
  if (query.isError) return <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
    <p role="status">Não foi possível carregar as pendências do evento.</p>
    <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
  </div>;
  const dates = query.data?.dates;
  if (!dates?.length) return null;
  const count = dates.reduce((total, date) => total + date.items.length, 0);
  return <Card className="mb-4 border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30">
    <CardHeader className="p-4 pb-2">
      <CardTitle className="flex flex-wrap items-center gap-2 text-base text-amber-950 dark:text-amber-100">
        <TriangleAlert className="size-4" aria-hidden="true" />
        Pendências do evento
        <Badge variant="outline" className="border-amber-300 text-amber-950 dark:border-amber-800 dark:text-amber-100" aria-label={pendencyCountLabel(count)}>
          {count}
        </Badge>
      </CardTitle>
    </CardHeader>
    <CardContent className="space-y-3 px-4 pb-4" aria-live="polite">
      {dates.map(date => <section key={date.dateEventId}>
        <h3 className="mb-1 flex flex-wrap items-center gap-2 text-sm font-semibold">
          {wallClockDateTimeBr(date.startDate)}
          {dates.length > 1 && <span className="text-xs font-normal">{pendencyCountLabel(date.items.length)}</span>}
        </h3>
        <ul className="divide-y divide-amber-200 border-t border-amber-200 dark:divide-amber-900 dark:border-amber-900">
          {date.items.map(item => {
            const copy = eventPendencyCopy(item);
            const action = actionFor(item, proposalId, date.dateEventId, permissions);
            return <li key={eventPendencyId(item)} className="flex flex-col gap-1 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div><p>{copy.title}</p>{copy.detail && <p className="text-xs text-amber-900 dark:text-amber-200">{copy.detail}</p>}</div>
              <Link to={action.to} className="inline-flex min-h-8 w-fit shrink-0 items-center gap-1 font-medium text-indigo-700 underline underline-offset-4 dark:text-indigo-300">
                {action.label}<ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </li>;
          })}
        </ul>
      </section>)}
    </CardContent>
  </Card>;
}
