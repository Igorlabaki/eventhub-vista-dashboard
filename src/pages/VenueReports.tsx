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
import { TeamReport } from "@/components/reports/TeamReport";
import { useUserStore } from "@/store/userStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";

export default function VenueReports() {
  const { id: venueId } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState("orcamentos");
  const [period, setPeriod] = useState<ReportPeriod>(initialReportPeriod);
  const [teamServiceId, setTeamServiceId] = useState<string>();
  const userId = useUserStore((state) => state.user?.id);
  const permission = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const venuePermissions = permission?.venueId === venueId
    ? permission?.permissions.split(",").map((value) => value.trim()) ?? []
    : [];
  const canSeeTeam = !!userId && venuePermissions.includes("VIEW_VENUE_ANALYSIS") && venuePermissions.includes("VIEW_PROPOSAL_INFO");
  const visibleTab = activeTab === "equipe" && !canSeeTeam ? "orcamentos" : activeTab;
  const { isLoading: isLoadingVenue } = useVenueStore();
  const { isLoading: isLoadingReports } = useVenueReportsStore();
  const loading = isLoadingVenue || isLoadingReports;

  return (
    <DashboardLayout>
      <ReportsHeader
        activeTab={visibleTab}
        onTabChange={setActiveTab}
        showTeam={canSeeTeam}
        selectedYear={period.year}
        selectedMonth={period.month}
        onYearChange={(year) => setPeriod((current) => withReportYear(current, year))}
        onMonthChange={(month) => setPeriod((current) => ({ ...current, month }))}
        onSelectAnnual={() => setPeriod((current) => ({ ...current, month: null }))}
      />
      <div key={visibleTab} className={panelEnter}>
        {visibleTab === "equipe" && venueId && userId ? (
          <TeamReport
            key={JSON.stringify([userId, venueId, period.year, period.month, teamServiceId])}
            viewerId={userId}
            venueId={venueId}
            year={Number(period.year)}
            month={period.month ?? undefined}
            serviceId={teamServiceId}
            onServiceChange={setTeamServiceId}
          />
        ) : loading ? (
          <VenueReportsSkeleton />
        ) : visibleTab === "orcamentos" ? (
          <BudgetsReport selectedYear={period.year} selectedMonth={period.month} />
        ) : visibleTab === "evento" ? (
          <EventsReport selectedYear={period.year} selectedMonth={period.month} />
        ) : venueId ? (
          <FinancialBalanceReport selectedYear={period.year} selectedMonth={period.month} venueId={venueId} />
        ) : null}
      </div>
    </DashboardLayout>
  );
}
