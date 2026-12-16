import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, Percent, Wallet, type LucideIcon } from "lucide-react";
import { MonthYearNavigator } from "@/components/proposal/MonthYearNavigator";
import { initialReportPeriod, withReportYear, type ReportPeriod } from "@/components/reports/report-period";
import {
  SellerActiveIncentives,
  SellerAvailableIncentives,
  SellerStandardRates,
  type ActiveIncentiveFilters,
  type SellerIncentives,
} from "@/components/sellers/SellerCommissionSettings";
import { SellerMarketplaceLayout } from "@/components/sellers/SellerMarketplaceLayout";
import { SellerCommissionExtract, type SellerExtractFilters } from "@/components/sellers/SellerReportPanels";
import { SELLER_MONTHS, SellerKpiSkeletonGrid, SellerLoadError } from "@/components/sellers/seller-panel-chrome";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { readSellerAccount, SellerMarketRequestError, sellerLoginTarget, vendorMarketApi } from "@/lib/seller-marketplace";
import {
  loadSellerTab,
  SELLER_COMMISSION_TABS,
  sellerCommissionSearch,
  sellerCommissionTab,
  sellerReportPeriod,
  type SellerCommissionTab,
  type SellerStatementStatus,
  type SellerTabReport,
} from "@/lib/seller-report-tabs";
import { clearSellerSession, sellerSpaceAccess } from "@/lib/seller-session";

const emptyFilters: SellerExtractFilters = { q: "", status: "", category: "" };
const tabIcons: Record<SellerCommissionTab, LucideIcon> = {
  comissoes: Wallet,
  taxas: Percent,
  incentivos: Gift,
};

export function SellerCommissionsView({
  tab,
  onTabChange,
  accountReady,
  loginHref,
  incentives,
  incentivesPending,
  incentivesFailed,
  onRetryIncentives,
  acceptingId,
  acceptErrorId,
  acceptError,
  notice,
  refreshFailed,
  onAccept,
  onRefreshLists,
  period,
  onPeriod,
  minimumYear,
  minimumMonth,
  report,
  reportPending,
  reportFailed,
  filters,
  hasPrevious,
  onFilters,
  onClearFilters,
  onPage,
  onRetryReport,
  activeFilters,
  onActiveFilters,
  onClearActiveFilters,
  historyOpen,
  onToggleHistory,
}: {
  tab: SellerCommissionTab;
  onTabChange: (tab: SellerCommissionTab) => void;
  accountReady: boolean;
  loginHref: string;
  incentives: SellerIncentives | null;
  incentivesPending: boolean;
  incentivesFailed: boolean;
  onRetryIncentives: () => void;
  acceptingId: string | null;
  acceptErrorId: string | null;
  acceptError: string | null;
  notice: string;
  refreshFailed: boolean;
  onAccept: (id: string) => void;
  onRefreshLists: () => void;
  period: ReportPeriod;
  onPeriod: (period: ReportPeriod) => void;
  minimumYear?: number;
  minimumMonth?: number;
  report: Extract<SellerTabReport, { tab: "comissoes" }> | null;
  reportPending: boolean;
  reportFailed: boolean;
  filters: SellerExtractFilters;
  hasPrevious: boolean;
  onFilters: (filters: SellerExtractFilters) => void;
  onClearFilters: () => void;
  onPage: (cursor?: string) => void;
  onRetryReport: () => void;
  activeFilters: ActiveIncentiveFilters;
  onActiveFilters: (filters: ActiveIncentiveFilters) => void;
  onClearActiveFilters: () => void;
  historyOpen: boolean;
  onToggleHistory: () => void;
}) {
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (notice === "Oferta aceita") noticeRef.current?.focus();
  }, [notice]);
  const panelId = `seller-commission-${tab}-panel`;
  return (
    <div className="grid gap-6">
      <Tabs value={tab} onValueChange={(value) => {
        const next = SELLER_COMMISSION_TABS.find((item) => item.value === value);
        if (next) onTabChange(next.value);
      }}>
        <TabsList aria-label="Comissões deste espaço" className="mb-0 flex h-auto w-fit max-w-full flex-wrap justify-start gap-1 rounded-lg border bg-white/80 p-1 text-foreground shadow-sm">
          {SELLER_COMMISSION_TABS.map((item) => {
            const Icon = tabIcons[item.value];
            return (
              <TabsTrigger key={item.value} value={item.value} id={`seller-commission-${item.value}-tab`} aria-controls={`seller-commission-${item.value}-panel`}
                className="inline-flex min-h-10 items-center gap-2 rounded-md border-b-4 border-transparent px-3 pb-1 pt-2 text-sm font-semibold hover:bg-slate-100 data-[state=active]:border-violet-500 data-[state=active]:bg-violet-100 data-[state=active]:text-violet-700 data-[state=active]:shadow-sm">
                <Icon size={16} className="shrink-0" aria-hidden="true" />
                {item.label}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>
      <div id={panelId} role="tabpanel" aria-labelledby={`seller-commission-${tab}-tab`} tabIndex={0} className="grid gap-6 outline-none">
        {notice && <p ref={noticeRef} tabIndex={-1} role="status" className="text-sm font-medium text-violet-800 outline-none">
          {notice}
          {notice === "Oferta aceita" && tab === "taxas" && (
            <button type="button" className="ml-2 underline" onClick={() => onTabChange("incentivos")}>Ver incentivos</button>
          )}
        </p>}
        {refreshFailed && <Button type="button" variant="outline" className="w-fit" onClick={onRefreshLists}>Atualizar listas</Button>}
        {tab === "comissoes" && <>
          <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
            <MonthYearNavigator
              selectedYear={Number(period.year)}
              selectedMonth={period.month === null ? -1 : period.month - 1}
              monthNames={SELLER_MONTHS}
              onYearChange={(year) => onPeriod(withReportYear(period, String(year)))}
              onMonthChange={(monthIndex) => onPeriod({ ...period, month: monthIndex + 1 })}
              onSelectAll={() => onPeriod({ ...period, month: null })}
              allSelected={period.month === null}
              minimumYear={minimumYear ?? 1900}
              maximumYear={9998}
              minimumMonth={minimumMonth}
              className="mb-0"
            />
          </div>
          <SellerCommissionExtract
            report={report} pending={reportPending} failed={reportFailed} filters={filters} hasPrevious={hasPrevious}
            onFilters={onFilters} onClear={onClearFilters} onPage={onPage} onRetry={onRetryReport}
          />
        </>}
        {tab !== "comissoes" && !accountReady && (
          <p className="rounded-2xl border bg-white p-5 text-sm shadow-sm">
            Entre com sua conta de vendedor para consultar e aceitar incentivos.{" "}
            <a className="font-medium text-violet-800 underline" href={loginHref}>Entrar</a>
          </p>
        )}
        {tab === "taxas" && accountReady && (
          incentivesPending ? <SellerKpiSkeletonGrid count={2} columns="xl:grid-cols-2" /> :
            incentivesFailed ? <SellerLoadError message="Não foi possível carregar os incentivos." onRetry={onRetryIncentives} /> :
              incentives && <>
                <SellerStandardRates data={incentives} />
                <SellerAvailableIncentives offers={incentives.offers} acceptingId={acceptingId} acceptErrorId={acceptErrorId} acceptError={acceptError} onAccept={onAccept} />
              </>
        )}
        {tab === "incentivos" && accountReady && (
          incentivesPending ? <SellerKpiSkeletonGrid count={3} /> :
            incentivesFailed ? <SellerLoadError message="Não foi possível carregar os incentivos." onRetry={onRetryIncentives} /> :
              incentives && <SellerActiveIncentives
                rows={incentives.activeAccepted ?? []}
                asOf={incentives.asOf ?? new Date().toISOString().slice(0, 10)}
                filters={activeFilters}
                historyOpen={historyOpen}
                onFilters={onActiveFilters}
                onClear={onClearActiveFilters}
                onToggleHistory={onToggleHistory}
                history={incentives.history}
              />
        )}
      </div>
    </div>
  );
}

function SellerCommissionsPage({ venueId }: { venueId: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const account = readSellerAccount();
  const client = useQueryClient();
  const tab = sellerCommissionTab(location.search);
  const [period, setPeriod] = useState(initialReportPeriod);
  const [filters, setFilters] = useState(emptyFilters);
  const [cursors, setCursors] = useState<string[]>([]);
  const [reload, setReload] = useState(0);
  const [metadata, setMetadata] = useState<{ activeSince: string | null }>();
  const [result, setResult] = useState<{ key: string; report: Extract<SellerTabReport, { tab: "comissoes" }> | null }>();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [acceptErrorId, setAcceptErrorId] = useState<string | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [activeFilters, setActiveFilters] = useState<ActiveIncentiveFilters>({ q: "", category: "", deadline: "" });
  const [historyOpen, setHistoryOpen] = useState(false);
  const acceptLock = useRef(false);
  const cursor = cursors.at(-1);
  const returnPath = location.pathname + location.search;
  const api = vendorMarketApi(account?.session ?? "");
  const incentivePath = `/spaces/${encodeURIComponent(venueId)}/incentives`;
  const incentiveKey = ["seller-incentives", account?.account.id, venueId];
  const incentives = useQuery({
    queryKey: incentiveKey,
    enabled: Boolean(account && venueId && tab !== "comissoes"),
    queryFn: ({ signal }) => api<SellerIncentives>(incentivePath, { signal }),
  });
  const requestKey = JSON.stringify([period.year, period.month, filters, cursor, reload]);
  const current = result?.key === requestKey ? result : undefined;

  useEffect(() => {
    if (tab !== "comissoes") return;
    const login = sellerLoginTarget(returnPath);
    const access = sellerSpaceAccess(venueId);
    if (!access) {
      navigate(login, { replace: true });
      return;
    }
    let stopped = false;
    const status = filters.status as SellerStatementStatus | "";
    void loadSellerTab(access, period, "comissoes", cursor, {
      status: status || undefined, category: filters.category || undefined, q: filters.q,
    }).then((value) => {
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
      if (value.tab !== "comissoes") return;
      setMetadata({ activeSince: value.activeSince });
      setResult({ key: requestKey, report: value });
    }).catch(() => {
      if (!stopped) setResult({ key: requestKey, report: null });
    });
    return () => { stopped = true; };
  }, [cursor, filters, navigate, period, requestKey, returnPath, tab, venueId]);

  const activeSince = metadata?.activeSince ?? null;
  const earliestYear = activeSince ? Number(activeSince.slice(0, 4)) : undefined;
  const firstMonth = earliestYear === Number(period.year) && activeSince ? Number(activeSince.slice(5, 7)) : 1;

  function openTab(next: SellerCommissionTab) {
    navigate({ pathname: location.pathname, search: sellerCommissionSearch(location.search, next) });
  }
  function applyFilters(next: SellerExtractFilters) {
    setCursors([]);
    setFilters(next);
  }
  function changePeriod(next: ReportPeriod) {
    setCursors([]);
    setPeriod(sellerReportPeriod(next, activeSince));
  }

  async function accept(id: string) {
    if (!account || acceptLock.current) return;
    acceptLock.current = true;
    setAcceptingId(id);
    setAcceptError(null);
    setAcceptErrorId(null);
    setNotice("");
    setRefreshFailed(false);
    try {
      await api(`${incentivePath}/${encodeURIComponent(id)}/accept`, { method: "POST" });
    } catch (error) {
      const gone = error instanceof SellerMarketRequestError && (error.status === 409 || error.status === 404);
      if (gone) {
        setNotice("Esta oferta ficou indisponível.");
        await incentives.refetch().catch(() => undefined);
      } else {
        setAcceptErrorId(id);
        setAcceptError(error instanceof SellerMarketRequestError ? error.message : "Não foi possível aceitar a oferta.");
      }
      setAcceptingId(null);
      acceptLock.current = false;
      return;
    }
    try {
      await client.invalidateQueries({ queryKey: incentiveKey });
      await incentives.refetch();
      setNotice("Oferta aceita");
    } catch {
      setRefreshFailed(true);
      setNotice("O aceite foi concluído.");
    }
    setAcceptingId(null);
    acceptLock.current = false;
  }

  return (
    <SellerMarketplaceLayout title="Comissões" subtitle="Taxas, comissões e incentivos deste espaço">
      <SellerCommissionsView
        tab={tab}
        onTabChange={openTab}
        accountReady={Boolean(account)}
        loginHref={sellerLoginTarget(returnPath)}
        incentives={incentives.data ?? null}
        incentivesPending={Boolean(account) && incentives.isPending}
        incentivesFailed={Boolean(account) && incentives.isError}
        onRetryIncentives={() => void incentives.refetch()}
        acceptingId={acceptingId}
        acceptErrorId={acceptErrorId}
        acceptError={acceptError}
        notice={notice}
        refreshFailed={refreshFailed}
        onAccept={(id) => void accept(id)}
        onRefreshLists={() => {
          setRefreshFailed(false);
          void incentives.refetch().then(() => setNotice("Oferta aceita")).catch(() => setRefreshFailed(true));
        }}
        period={period}
        onPeriod={changePeriod}
        minimumYear={earliestYear}
        minimumMonth={firstMonth - 1}
        report={current?.report ?? null}
        reportPending={tab === "comissoes" && !current}
        reportFailed={Boolean(current && !current.report)}
        filters={filters}
        hasPrevious={cursors.length > 0}
        onFilters={applyFilters}
        onClearFilters={() => applyFilters(emptyFilters)}
        onPage={(next) => setCursors((stack) => next ? [...stack, next] : stack.slice(0, -1))}
        onRetryReport={() => {
          if (cursor) setCursors([]);
          setReload((value) => value + 1);
        }}
        activeFilters={activeFilters}
        onActiveFilters={setActiveFilters}
        onClearActiveFilters={() => setActiveFilters({ q: "", category: "", deadline: "" })}
        historyOpen={historyOpen}
        onToggleHistory={() => setHistoryOpen((open) => !open)}
      />
    </SellerMarketplaceLayout>
  );
}

export default function SellerCommissions() {
  const { venueId = "" } = useParams<{ venueId: string }>();
  return <SellerCommissionsPage key={venueId} venueId={venueId} />;
}
