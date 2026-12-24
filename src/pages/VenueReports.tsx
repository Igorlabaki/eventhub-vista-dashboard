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
import { CommercialAnalysisReport } from "@/components/reports/CommercialAnalysisReport";
import { SimulatorsReport } from "@/components/reports/SimulatorsReport";
import { useUserStore } from "@/store/userStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { ExportReportsButton, ExportReportsDialog } from "@/components/reports/ExportReportsDialog";
import { downloadPdfBlob, EXPORT_ERROR_MESSAGE, exportPeriodLabel, venueExportSections, type VenueExportSection } from "@/components/reports/report-export";
import { exportVenueReportsPdf } from "@/components/reports/venue-report-export";
import { brandingFromVenue } from "@/components/reports/report-theme";

export default function VenueReports() {
  const { id: venueId } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState("orcamentos");
  const [period, setPeriod] = useState<ReportPeriod>(initialReportPeriod);
  const [teamServiceId, setTeamServiceId] = useState<string>();
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const userId = useUserStore((state) => state.user?.id);
  const venueName = useVenueStore((state) => state.selectedVenue?.name) ?? "Espaço";
  const permission = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const venuePermissions = permission?.venueId === venueId
    ? permission?.permissions.split(",").map((value) => value.trim()) ?? []
    : [];
  const canSeeTeam = !!userId && venuePermissions.includes("VIEW_VENUE_ANALYSIS") && venuePermissions.includes("VIEW_PROPOSAL_INFO");
  const visibleTab = activeTab === "equipe" && !canSeeTeam ? "orcamentos" : activeTab;
  const { isLoading: isLoadingVenue } = useVenueStore();
  const { isLoading: isLoadingReports } = useVenueReportsStore();
  const loading = isLoadingVenue || isLoadingReports;
  const exportSections = venueExportSections(canSeeTeam);

  const generatePdf = async (sections: VenueExportSection[]) => {
    if (!venueId || exporting || sections.length === 0) return;
    setExporting(true);
    setExportError(null);
    try {
      const venue = useVenueStore.getState().selectedVenue;
      const file = await exportVenueReportsPdf({
        venueId,
        venueName: venue?.name ?? venueName,
        year: period.year,
        month: period.month,
        sections,
        canSeeTeam,
        teamServiceId,
        branding: brandingFromVenue(venue, venueName),
      });
      downloadPdfBlob(file.blob, file.fileName);
      setExportOpen(false);
    } catch {
      setExportError(EXPORT_ERROR_MESSAGE);
    } finally {
      setExporting(false);
    }
  };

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
        exportAction={<ExportReportsButton onClick={() => { setExportError(null); setExportOpen(true); }} />}
      />
      <ExportReportsDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        sections={exportSections}
        periodLabel={exportPeriodLabel(period.year, period.month)}
        generating={exporting}
        error={exportError}
        onGenerate={(sections) => { void generatePdf(sections); }}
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
        ) : visibleTab === "analise-comercial" && venueId ? (
          <CommercialAnalysisReport venueId={venueId} year={Number(period.year)} month={period.month} />
        ) : visibleTab === "simuladores" && venueId ? (
          <SimulatorsReport venueId={venueId} year={Number(period.year)} month={period.month} />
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
