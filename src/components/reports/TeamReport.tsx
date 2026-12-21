import { useEffect, useState, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Layers, ListChecks, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTeamReport, getTeamUserDates, type TeamReportFilters, type TeamReportRow } from "@/services/team-report.service";
import { ReportMetricCard } from "./ReportsChartCard";
import { blockErrorMessage } from "./report-blocks";
import { VenueReportsSkeleton } from "./VenueReportsSkeleton";

const weekdays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const shortWeekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const cardClass = "min-w-0 rounded-2xl border bg-white p-4 shadow-sm sm:p-5";
const emptyMessage = "Nenhuma escala confirmada para os filtros selecionados.";

function ReportError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 py-4 text-sm text-slate-600">
      <p>{blockErrorMessage(error)}</p>
      <Button type="button" size="sm" variant="outline" onClick={retry}>Tentar novamente</Button>
    </div>
  );
}

function TeamWeekdays({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts);
  return (
    <section className={cardClass}>
      <h2 className="font-semibold text-slate-900">Alocações por dia da semana</h2>
      <ul className="mt-4 grid grid-cols-7 gap-1 sm:gap-2">
        {weekdays.map((day, index) => (
          <li key={day} className="min-w-0">
            <span className="sr-only">{day}, {counts[index]} alocações</span>
            <div aria-hidden="true" className="flex flex-col items-center gap-1 text-xs text-slate-600">
              <div className="flex h-32 w-full flex-col items-center justify-end border-b border-slate-200">
                <span className="mb-1 font-semibold tabular-nums text-slate-900">{counts[index]}</span>
                <div className="w-full max-w-10 rounded-t-md bg-violet-500" style={{ height: `${counts[index] / max * 78}%` }} />
              </div>
              <span>{shortWeekdays[index]}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UserHistory({ filters, viewerId, user }: { filters: TeamReportFilters; viewerId: string; user: TeamReportRow }) {
  const history = useInfiniteQuery({
    queryKey: ["team-report-user-dates", viewerId, filters, user.userId],
    queryFn: ({ pageParam, signal }) => getTeamUserDates(filters, user.userId, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) => pagination.page * pagination.pageSize < pagination.total ? pagination.page + 1 : undefined,
  });

  let content: ReactNode;
  if (history.isPending) {
    content = <p role="status" className="py-4 text-sm text-slate-500">Carregando escalas…</p>;
  } else if (history.isError && !history.isFetchNextPageError) {
    content = <ReportError error={history.error} retry={() => void history.refetch()} />;
  } else {
    const dates = history.data?.pages.flatMap((page) => page.dates) ?? [];
    content = dates.length ? (
      <>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-700">
              <tr>{["Data", "Evento", "Serviços"].map((heading) => <th key={heading} scope="col" className="px-2 py-2">{heading}</th>)}</tr>
            </thead>
            <tbody>
              {dates.map((date) => (
                <tr key={date.dateEventId} className="border-b border-slate-100 align-top">
                  <td className="whitespace-nowrap px-2 py-2"><time dateTime={date.day}>{date.day.split("-").reverse().join("/")}</time></td>
                  <td className="px-2 py-2">{date.title}</td>
                  <td className="px-2 py-2">{date.services.map(({ name }) => name).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {history.isFetchNextPageError ? (
          <ReportError error={history.error} retry={() => void history.fetchNextPage()} />
        ) : history.hasNextPage && (
          <Button type="button" size="sm" variant="outline" className="mt-3" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
            {history.isFetchingNextPage ? "Carregando…" : "Carregar mais datas"}
          </Button>
        )}
      </>
    ) : <p className="py-4 text-sm text-slate-500">{emptyMessage}</p>;
  }

  return (
    <section className={cardClass} aria-label={`Histórico de ${user.userName}`}>
      <h2 className="font-semibold text-slate-900">Histórico de {user.userName}</h2>
      <p className="mb-3 text-sm text-slate-500">Últimas datas escaladas</p>
      {content}
    </section>
  );
}

type TeamReportProps = TeamReportFilters & { viewerId: string; onServiceChange: (serviceId?: string) => void };

export function TeamReport({ viewerId, onServiceChange, ...filters }: TeamReportProps) {
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState<string>();
  const report = useQuery({
    queryKey: ["team-report", viewerId, filters, page],
    queryFn: ({ signal }) => getTeamReport(filters, page, signal),
  });
  const data = report.data;
  const serviceValid = !filters.serviceId || !!data?.availableServices.some(({ serviceId }) => serviceId === filters.serviceId);

  useEffect(() => {
    if (report.isSuccess && !serviceValid) onServiceChange(undefined);
  }, [report.isSuccess, serviceValid, onServiceChange]);

  useEffect(() => {
    if (!report.isSuccess) return;
    if (selectedUserId && !data?.rows.some((user) => user.userId === selectedUserId)) setSelectedUserId(undefined);
  }, [report.isSuccess, data?.rows, selectedUserId]);

  useEffect(() => {
    if (data && page > 1 && (page - 1) * data.pagination.pageSize >= data.pagination.total) {
      setPage(Math.max(1, Math.ceil(data.pagination.total / data.pagination.pageSize)));
    }
  }, [data, page]);

  if (report.isPending) return <VenueReportsSkeleton />;
  if (report.isError) return <section className={cardClass}><ReportError error={report.error} retry={() => void report.refetch()} /></section>;
  if (!serviceValid) return <VenueReportsSkeleton />;

  const { availableServices, columns, pagination, rows, summary } = report.data;
  const selected = rows.find((user) => user.userId === selectedUserId);
  const maxCount = Math.max(1, ...rows.map((row) => row.assignments));
  const lastPage = Math.max(1, Math.ceil(pagination.total / pagination.pageSize));
  const goToPage = (nextPage: number) => {
    setSelectedUserId(undefined);
    setPage(nextPage);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <ReportMetricCard label="Usuários escalados" value={summary.users.toLocaleString("pt-BR")} icon={<Users className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Dias-pessoa" value={summary.peopleDays.toLocaleString("pt-BR")} icon={<CalendarDays className="h-5 w-5" aria-hidden />}>
          <p className="mt-2 text-xs text-slate-500">Soma dos dias por usuário</p>
        </ReportMetricCard>
        <ReportMetricCard label="Alocações" value={summary.assignments.toLocaleString("pt-BR")} icon={<Layers className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Serviços" value={summary.services.toLocaleString("pt-BR")} icon={<ListChecks className="h-5 w-5" aria-hidden />} accent />
      </div>

      <section className={cardClass}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Usuários por serviço</h2>
            <p className="text-sm text-slate-500">Escalas confirmadas em datas já passadas</p>
          </div>
          <select
            aria-label="Filtrar por serviço"
            className="max-w-full rounded-lg border bg-white px-3 py-2 text-sm"
            value={filters.serviceId ?? ""}
            onChange={(event) => onServiceChange(event.target.value || undefined)}
          >
            <option value="">Todos os serviços</option>
            {availableServices.map(({ serviceId, name }) => <option key={serviceId} value={serviceId}>{name}</option>)}
          </select>
        </div>

        {summary.users === 0 ? <p className="py-5 text-sm text-slate-500">{emptyMessage}</p> : (
          <>
            <div className="overflow-x-auto rounded-lg border" role="region" aria-label="Tabela de usuários por serviço" tabIndex={0}>
              <table className="w-full text-sm">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th scope="col" className="sticky left-0 z-10 bg-slate-100 px-3 py-2 text-left">Usuário</th>
                    <th scope="col" aria-sort="descending" className="whitespace-nowrap px-3 py-2">Dias escalados <span aria-hidden="true">↓</span></th>
                    <th scope="col" className="px-3 py-2">Alocações</th>
                    {columns.map(({ serviceId, name }) => <th key={serviceId} scope="col" className="px-3 py-2">{name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((user) => {
                    const isSelected = selectedUserId === user.userId;
                    return (
                      <tr key={user.userId} className={`border-t ${isSelected ? "bg-violet-50" : ""}`}>
                        <th scope="row" className={`sticky left-0 z-10 min-w-28 max-w-48 p-0 text-left ${isSelected ? "bg-violet-50" : "bg-white"}`}>
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            className="flex w-full items-center gap-1 break-words px-2 py-2 text-left font-medium text-slate-900 hover:text-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-600"
                            onClick={() => setSelectedUserId(isSelected ? undefined : user.userId)}
                          >
                            <ChevronRight aria-hidden="true" className={`h-4 w-4 shrink-0 ${isSelected ? "text-violet-700" : "text-slate-400"}`} />
                            <span className="min-w-0">{user.userName}</span>
                          </button>
                        </th>
                        <td className="text-center font-semibold tabular-nums">{user.scheduledDays}</td>
                        <td className="text-center font-semibold tabular-nums">{user.assignments}</td>
                        {columns.map(({ serviceId }) => {
                          const count = user.serviceCounts[serviceId] ?? 0;
                          return (
                            <td key={serviceId} className="px-3 text-center tabular-nums text-slate-900" style={{ backgroundColor: count ? `rgb(139 92 246 / ${0.1 + 0.35 * count / maxCount})` : undefined }}>
                              {count || "—"}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <p>Cada data conta uma vez por usuário.</p>
              {lastPage > 1 && (
                <nav aria-label="Páginas de usuários" className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="icon" aria-label="Página anterior" disabled={page === 1} onClick={() => goToPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                  <span>Página {page} de {lastPage}</span>
                  <Button type="button" variant="outline" size="icon" aria-label="Próxima página" disabled={page >= lastPage} onClick={() => goToPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
                </nav>
              )}
            </div>
          </>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <TeamWeekdays counts={report.data.weekdays} />
        {selected ? <UserHistory key={selected.userId} viewerId={viewerId} filters={filters} user={selected} /> : (
          <section className={cardClass}>
            <h2 className="font-semibold text-slate-900">Histórico individual</h2>
            <p className="mt-2 text-sm text-slate-500">Selecione um usuário para ver as escalas dele.</p>
          </section>
        )}
      </div>
    </div>
  );
}
