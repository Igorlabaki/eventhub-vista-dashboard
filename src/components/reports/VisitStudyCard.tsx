import { CalendarCheck } from "lucide-react";
import { useReportVisitStudy } from "@/hooks/venue/queries/venueReportBlocks";
import { VisitStudyData } from "@/types/venue";
import { ReportBlock } from "./ReportBlock";
import { formatDays, formatRate } from "./report-blocks";

export function visitStudyIsEmpty(data?: VisitStudyData): boolean {
  if (!data) return false;
  const volume = data.visits.held + data.visits.upcoming + data.visits.unlinked;
  return volume === 0 && data.comparison.withVisit.total === 0 && data.comparison.withoutVisit.total === 0;
}

export function VisitStudyView({
  year,
  data,
  isLoading,
  error,
  onRetry,
}: {
  year: number;
  data?: VisitStudyData;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <ReportBlock
      icon={CalendarCheck}
      title="Estudo de visitas"
      subtitle={`Visitas com data em ${year}`}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      isEmpty={visitStudyIsEmpty(data)}
    >
      {data && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-6">
            <div>
              <p className="text-2xl font-semibold tracking-tight text-slate-900">{formatRate(data.conversion.rate)}</p>
              <p className="text-xs text-slate-500">{data.conversion.approved} de {data.conversion.considered} fecharam</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tracking-tight text-slate-900">{formatDays(data.medianDays)}</p>
              <p className="text-xs text-slate-500">mediana até o fechamento</p>
            </div>
          </div>
          <p className="text-sm text-slate-600">
            {data.conversion.closedBeforeVisit} já {data.conversion.closedBeforeVisit === 1 ? "fechado" : "fechados"} antes da visita
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-lg font-semibold text-slate-900">{data.visits.held}</p>
              <p className="text-xs text-slate-500">realizadas</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-lg font-semibold text-slate-900">{data.visits.upcoming}</p>
              <p className="text-xs text-slate-500">futuras</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-lg font-semibold text-slate-900">{data.visits.unlinked}</p>
              <p className="text-xs text-slate-500">sem orçamento</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-lg font-semibold text-slate-900">{formatRate(data.comparison.withVisit.rate)}</p>
              <p className="text-xs text-slate-500">com visita · {data.comparison.withVisit.approved} de {data.comparison.withVisit.total}</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-lg font-semibold text-slate-900">{formatRate(data.comparison.withoutVisit.rate)}</p>
              <p className="text-xs text-slate-500">sem visita · {data.comparison.withoutVisit.approved} de {data.comparison.withoutVisit.total}</p>
            </div>
          </div>
        </div>
      )}
    </ReportBlock>
  );
}

export function VisitStudyCard({ venueId, year }: { venueId?: string; year: number }) {
  const query = useReportVisitStudy(venueId, year);
  return (
    <VisitStudyView
      year={year}
      data={query.data}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
    />
  );
}
