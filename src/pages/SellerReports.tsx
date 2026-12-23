import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ReportsHeader } from "@/components/reports/ReportsHeader";
import { initialReportPeriod, withReportYear, type ReportPeriod } from "@/components/reports/report-period";
import { panelEnter } from "@/components/reports/SlidingSelection";
import { SellerMarketplaceLayout } from "@/components/sellers/SellerMarketplaceLayout";
import { SellerReportPanelSkeleton, SellerReportsView } from "@/components/sellers/SellerReportPanels";
import { SellerLoadError } from "@/components/sellers/seller-panel-chrome";
import { sellerLoginTarget } from "@/lib/seller-marketplace";
import {
  loadSellerTab, reportCivilLabel, SELLER_REPORT_TABS, sellerReportPeriod,
  type SellerReportTab, type SellerTabReport,
} from "@/lib/seller-report-tabs";
import { clearSellerSession, sellerSpaceAccess } from "@/lib/seller-session";
import { ExportReportsButton, ExportReportsDialog } from "@/components/reports/ExportReportsDialog";
import { downloadPdfBlob, EXPORT_ERROR_MESSAGE, exportPeriodLabel, sellerExportSections, type SellerExportSection } from "@/components/reports/report-export";
import { exportSellerReportsPdf } from "@/components/reports/seller-report-export";

type Result = { key: string; report: SellerTabReport | null };

function SellerReportsPage({ venueId }: { venueId: string }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [tab, setTab] = useState<SellerReportTab>("orcamentos");
  const [period, setPeriod] = useState(initialReportPeriod);
  const [cursors, setCursors] = useState<string[]>([]);
  const [reload, setReload] = useState(0);
  const [metadata, setMetadata] = useState<Pick<SellerTabReport, "venueName" | "activeSince">>();
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [result, setResult] = useState<Result>();
  const cursor = cursors.at(-1);
  const requestKey = JSON.stringify([tab, period.year, period.month, cursor, reload]);
  const current = result?.key === requestKey ? result : undefined;

  useEffect(() => {
    const login = sellerLoginTarget(pathname + search);
    const access = sellerSpaceAccess(venueId);
    if (!access) {
      navigate(login, { replace: true });
      return;
    }
    let stopped = false;
    void loadSellerTab(access, period, tab, cursor).then((value) => {
      if (stopped) return;
      if (value === "space-denied") {
        navigate("/vendedor", { replace: true, state: { unavailableSpace: true } });
        return;
      }
      if (value === "denied") {
        clearSellerSession();
        navigate(login, { replace: true });
        return;
      }
      setMetadata({ venueName: value.venueName, activeSince: value.activeSince });
      setResult({ key: requestKey, report: value });
    }).catch(() => {
      if (!stopped) setResult({ key: requestKey, report: null });
    });
    return () => { stopped = true; };
  }, [cursor, navigate, pathname, period, requestKey, search, tab, venueId]);

  const activeSince = metadata?.activeSince ?? null;
  const earliestYear = activeSince ? Number(activeSince.slice(0, 4)) : undefined;
  const firstMonth = earliestYear === Number(period.year) && activeSince
    ? Number(activeSince.slice(5, 7)) : 1;
  const updatePeriod = (next: ReportPeriod) => {
    setCursors([]);
    setPeriod(sellerReportPeriod(next, activeSince));
  };
  const titleId = (value: SellerReportTab) => `seller-report-${value}-tab`;
  const generatePdf = async (sections: SellerExportSection[]) => {
    const access = sellerSpaceAccess(venueId);
    if (!access || exporting || sections.length === 0) return;
    setExporting(true);
    setExportError(null);
    try {
      const file = await exportSellerReportsPdf({ access, period, sections });
      downloadPdfBlob(file.blob, file.fileName);
      setExportOpen(false);
    } catch {
      setExportError(EXPORT_ERROR_MESSAGE);
    } finally {
      setExporting(false);
    }
  };
  return (
    <SellerMarketplaceLayout title="Relatórios" subtitle={metadata?.venueName ?? "Números das suas indicações"}>
      <ReportsHeader
        activeTab={tab}
        options={SELLER_REPORT_TABS}
        onTabChange={(value) => { setTab(value); setCursors([]); }}
        selectedYear={period.year}
        selectedMonth={period.month}
        minimumYear={earliestYear ?? 1900}
        maximumYear={9998}
        minimumMonth={firstMonth - 1}
        onYearChange={(year) => updatePeriod(withReportYear(period, year))}
        onMonthChange={(month) => updatePeriod({ ...period, month })}
        onSelectAnnual={() => updatePeriod({ ...period, month: null })}
        tabId={titleId}
        panelId={`seller-report-${tab}-panel`}
        exportAction={<ExportReportsButton onClick={() => { setExportError(null); setExportOpen(true); }} />}
        periodNote={activeSince && (
          <p className="mt-3 text-center text-sm text-slate-500">Vendedor neste espaço desde {reportCivilLabel(activeSince)}</p>
        )}
      />
      <ExportReportsDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        sections={sellerExportSections()}
        periodLabel={exportPeriodLabel(period.year, period.month)}
        generating={exporting}
        error={exportError}
        onGenerate={(sections) => { void generatePdf(sections); }}
      />
      <div key={tab} id={`seller-report-${tab}-panel`} role="tabpanel" aria-labelledby={titleId(tab)} tabIndex={0} className={panelEnter}>
        {!current ? <SellerReportPanelSkeleton tab={tab} /> : !current.report ? (
          <SellerLoadError message="Não foi possível carregar o relatório." onRetry={() => {
            if (cursor) setCursors([]);
            setReload((value) => value + 1);
          }} />
        ) : (
          <SellerReportsView report={current.report} hasPrevious={cursors.length > 0}
            onPage={(next) => setCursors((stack) => next ? [...stack, next] : stack.slice(0, -1))} />
        )}
      </div>
    </SellerMarketplaceLayout>
  );
}

export default function SellerReports() {
  const { venueId = "" } = useParams<{ venueId: string }>();
  return <SellerReportsPage key={venueId} venueId={venueId} />;
}
