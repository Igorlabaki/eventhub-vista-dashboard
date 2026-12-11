import { useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { useVenueReportsStore } from "@/store/venueReportsStore";
import { ReportsChartCard } from "./ReportsChartCard";
import { OccupancyCard } from "./OccupancyCard";
import { ServiceAdherenceCard } from "./ServiceAdherenceCard";
import { EventProfileCard } from "./EventProfileCard";
import { EventOriginCard } from "./EventOriginCard";
import { VisitStudyCard } from "./VisitStudyCard";
import { alignMonths, averageMonths, ReportInput } from "./report-metrics";
import { useAnalysisYear } from "./useAnalysisYear";

interface EventsReportProps {
  selectedYear: string;
  selectedMonth: number | null;
}

export function EventsReport({ selectedYear, selectedMonth }: EventsReportProps) {
  const { id: venueId } = useParams<{ id: string }>();
  const { monthlyEventsData, trafficEventsData, fetchEventsData, fetchEventsTraffic, monthlyBudgetsData, fetchBudgetsData } = useVenueReportsStore();
  const previousYear = String(Number(selectedYear) - 1);
  const previousEvents = useAnalysisYear(venueId, previousYear, true);
  const previousBudgets = useAnalysisYear(venueId, previousYear);

  const fetchSeries = useCallback(async () => {
    if (!venueId) return;
    await fetchEventsData({ venueId, year: selectedYear, approved: true });
    await fetchBudgetsData({ venueId, year: selectedYear, approved: false });
  }, [venueId, selectedYear, fetchEventsData, fetchBudgetsData]);

  const fetchTraffic = useCallback(async () => {
    if (!venueId) return;
    await fetchEventsTraffic({ venueId, year: selectedYear, approved: true, month: selectedMonth ?? undefined });
  }, [venueId, selectedYear, selectedMonth, fetchEventsTraffic]);

  useEffect(() => {
    fetchSeries();
  }, [fetchSeries]);

  useEffect(() => {
    fetchTraffic();
  }, [fetchTraffic]);

  const input: ReportInput = {
    kind: "eventos",
    year: selectedYear,
    previousYear,
    current: {
      count: monthlyEventsData.total.count,
      amount: monthlyEventsData.total.total,
      guests: monthlyEventsData.total.guestNumber,
      approved: monthlyEventsData.total.count,
      proposals: monthlyBudgetsData.total.count,
    },
    previous: previousEvents && previousBudgets ? {
      count: previousEvents.total.count,
      amount: previousEvents.total.total,
      guests: previousEvents.total.guestNumber,
      approved: previousEvents.total.count,
      proposals: previousBudgets.total.count,
    } : null,
    countMonths: alignMonths(monthlyEventsData.analysisEventsByMonth, "count"),
    amountMonths: alignMonths(monthlyEventsData.analysisEventsByMonth, "total"),
    guestMonths: alignMonths(monthlyEventsData.analysisEventsByMonth, "guestNumber"),
    approvedMonths: alignMonths(monthlyEventsData.analysisEventsByMonth, "count"),
    proposalMonths: alignMonths(monthlyBudgetsData.analysisProposalByMonth, "count"),
    traffic: trafficEventsData.sortedSources,
    categories: trafficEventsData.categories,
    previousMonths: previousEvents && previousBudgets ? {
      count: alignMonths(previousEvents.analysisEventsByMonth, "count"),
      approved: alignMonths(previousEvents.analysisEventsByMonth, "count"),
      proposals: alignMonths(previousBudgets.analysisProposalByMonth, "count"),
      amount: alignMonths(previousEvents.analysisEventsByMonth, "total"),
      guests: alignMonths(previousEvents.analysisEventsByMonth, "guestNumber"),
    } : null,
    averageMonths: averageMonths(monthlyBudgetsData.averageByMonth, "approved"),
    month: selectedMonth,
  };

  const year = Number(selectedYear);

  return (
    <div className="space-y-4">
      <ReportsChartCard kind="eventos" input={input} />
      <OccupancyCard venueId={venueId} year={year} month={selectedMonth} />
      <div className="grid gap-4 lg:grid-cols-2">
        <ServiceAdherenceCard venueId={venueId} year={year} month={selectedMonth} />
        <EventProfileCard venueId={venueId} year={year} month={selectedMonth} />
      </div>
      <VisitStudyCard venueId={venueId} year={year} month={selectedMonth} />
      <EventOriginCard venueId={venueId} year={year} month={selectedMonth} />
    </div>
  );
}
