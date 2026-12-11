import { useState } from "react";
import { useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useVenueReportsStore } from "@/store/venueReportsStore";
import { VenueReportsSkeleton } from "@/components/reports/VenueReportsSkeleton";
import { useVenueStore } from "@/store/venueStore";
import { ReportsHeader } from "@/components/reports/ReportsHeader";
import { EventsReport } from "@/components/reports/EventsReport";
import { BudgetsReport } from "@/components/reports/BudgetsReport";
import { FinancialBalanceReport } from "@/components/reports/FinancialBalanceReport";
import { panelEnter } from "@/components/reports/SlidingSelection";
import { initialReportPeriod, ReportPeriod, withReportYear } from "@/components/reports/report-period";

export default function VenueReports() {
  const { id: venueId } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState("orcamentos");
  const [period, setPeriod] = useState<ReportPeriod>(initialReportPeriod);
  const { isLoading: isLoadingVenue } = useVenueStore();
  const { isLoading: isLoadingReports } = useVenueReportsStore();
  const loading = isLoadingVenue || isLoadingReports;

  return (
    <DashboardLayout>
      <ReportsHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedYear={period.year}
        selectedMonth={period.month}
        onYearChange={(year) => setPeriod((current) => withReportYear(current, year))}
        onMonthChange={(month) => setPeriod((current) => ({ ...current, month }))}
        onSelectAnnual={() => setPeriod((current) => ({ ...current, month: null }))}
      />
      <div key={activeTab} className={panelEnter}>
        {loading ? (
          <VenueReportsSkeleton />
        ) : activeTab === "orcamentos" ? (
          <BudgetsReport selectedYear={period.year} selectedMonth={period.month} />
        ) : activeTab === "evento" ? (
          <EventsReport selectedYear={period.year} selectedMonth={period.month} />
        ) : venueId ? (
          <FinancialBalanceReport selectedYear={period.year} selectedMonth={period.month} venueId={venueId} />
        ) : null}
      </div>
    </DashboardLayout>
  );
}
