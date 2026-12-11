import { useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { useVenueReportsStore } from "@/store/venueReportsStore";
import { ReportsChartCard } from "./ReportsChartCard";
import { LeadTimeCard } from "./LeadTimeCard";
import { alignMonths, averageMonths, ReportInput } from "./report-metrics";
import { useAnalysisYear } from "./useAnalysisYear";

interface BudgetsReportProps {
  selectedYear: string;
  selectedMonth: number | null;
}

export function BudgetsReport({ selectedYear, selectedMonth }: BudgetsReportProps) {
  const { id: venueId } = useParams<{ id: string }>();
  const { monthlyBudgetsData, trafficBudgetsData, fetchBudgetsData, fetchBudgetsTraffic, monthlyEventsData, fetchEventsData } = useVenueReportsStore();
  const previousYear = String(Number(selectedYear) - 1);
  const previous = useAnalysisYear(venueId, previousYear);

  const fetchSeries = useCallback(async () => {
    if (!venueId) return;
    await fetchBudgetsData({ venueId, year: selectedYear, approved: false });
    await fetchEventsData({ venueId, year: selectedYear, approved: true });
  }, [venueId, selectedYear, fetchBudgetsData, fetchEventsData]);

  const fetchTraffic = useCallback(async () => {
    if (!venueId) return;
    await fetchBudgetsTraffic({ venueId, year: selectedYear, approved: false, month: selectedMonth ?? undefined });
  }, [venueId, selectedYear, selectedMonth, fetchBudgetsTraffic]);

  useEffect(() => {
    fetchSeries();
  }, [fetchSeries]);

  useEffect(() => {
    fetchTraffic();
  }, [fetchTraffic]);

  const input: ReportInput = {
    kind: "orcamentos",
    year: selectedYear,
    previousYear,
    current: {
      count: monthlyBudgetsData.total.count,
      amount: monthlyBudgetsData.total.total,
      guests: monthlyBudgetsData.total.guestNumber,
      approved: monthlyEventsData.total.count,
      proposals: monthlyBudgetsData.total.count,
    },
    previous: previous ? {
      count: previous.total.count,
      amount: previous.total.total,
      guests: previous.total.guestNumber,
      approved: previous.approved.count,
      proposals: previous.total.count,
    } : null,
    countMonths: alignMonths(monthlyBudgetsData.analysisProposalByMonth, "count"),
    amountMonths: alignMonths(monthlyBudgetsData.analysisProposalByMonth, "total"),
    guestMonths: alignMonths(monthlyBudgetsData.analysisProposalByMonth, "guestNumber"),
    approvedMonths: alignMonths(monthlyEventsData.analysisEventsByMonth, "count"),
    proposalMonths: alignMonths(monthlyBudgetsData.analysisProposalByMonth, "count"),
    traffic: trafficBudgetsData.sortedSources,
    categories: trafficBudgetsData.categories,
    previousMonths: previous ? {
      count: alignMonths(previous.analysisProposalByMonth, "count"),
      approved: alignMonths(previous.analysisEventsByMonth, "count"),
      proposals: alignMonths(previous.analysisProposalByMonth, "count"),
      amount: alignMonths(previous.analysisProposalByMonth, "total"),
      guests: alignMonths(previous.analysisProposalByMonth, "guestNumber"),
    } : null,
    averageMonths: averageMonths(monthlyBudgetsData.averageByMonth, "proposals"),
    month: selectedMonth,
  };

  return (
    <div className="space-y-4">
      <ReportsChartCard kind="orcamentos" input={input} />
      <LeadTimeCard venueId={venueId} year={Number(selectedYear)} month={selectedMonth} />
    </div>
  );
}
