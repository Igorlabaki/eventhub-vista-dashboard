import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { SellerMarketplaceLayout } from "@/components/sellers/SellerMarketplaceLayout";
import { sellerRateOrigin } from "@/types/partner";
import { sellerLoginTarget } from "@/lib/seller-marketplace";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SellerKpiCard,
  SellerLoadError,
  SellerOverviewSkeleton,
  SellerPeriodFilter,
  SELLER_CONVERSION_ICON,
  SELLER_PERIOD_CARDS,
  SELLER_RATE_ICON,
  SELLER_REVIEW_ICON,
  sellerMoney,
  sellerPercent,
  sellerQuotesPerClose,
} from "@/components/sellers/seller-panel-chrome";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import {
  clearSellerSession, loadSellerSpace, sellerReportQuery,
  readSellerOverview,
  readSellerReport,
  sellerSpaceAccess,
  type SellerReport,
} from "@/lib/seller-session";
import { indicationShareUrl } from "@/pages/PartnerPortal";
import { copyIndication, type PortalProjection } from "@/services/partner-portal.service";

const PERIOD_KEYS = ["requests", "closed", "generated", "pending", "paid"] as const;

function periodCards(keys: Array<(typeof PERIOD_KEYS)[number]>, report: SellerReport | null, numbersLoading: boolean) {
  return keys.map((key) => {
    const card = SELLER_PERIOD_CARDS.find((item) => item.key === key);
    if (!card) return null;
    const raw = report ? report[card.key] : null;
    const value = raw === null ? "—" : card.money ? sellerMoney(String(raw)) : String(raw);
    return (
      <SellerKpiCard
        key={card.key}
        label={card.label}
        value={value}
        icon={card.icon}
        iconClass={card.iconClass}
        loading={numbersLoading}
      />
    );
  });
}

export function SellerCopyIndication({ projection }: { projection: PortalProjection }) {
  async function share() {
    const url = indicationShareUrl(projection, window.location.origin);
    const wrote = await copyIndication(url, (value) => navigator.clipboard.writeText(value)).catch(() => false);
    if (wrote) notifySuccess({ title: "Link copiado", description: "O endereço está na área de transferência." });
    else notifyError(new Error("Não foi possível copiar o link."));
  }
  return <Button type="button" onClick={() => void share()}><Link2 aria-hidden="true" />Copiar link de indicação</Button>;
}

export function SellerOverviewView({
  projection,
  report,
  year,
  month,
  numbersLoading,
  failed,
  onYearChange,
  onMonthChange,
  onSelectAll,
  onRetry,
}: {
  projection: PortalProjection;
  report: SellerReport | null;
  year: number;
  month: number | null;
  numbersLoading: boolean;
  failed: boolean;
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
  onSelectAll: () => void;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-4">
      <SellerPeriodFilter
        year={year}
        month={month}
        onYearChange={onYearChange}
        onMonthChange={onMonthChange}
        onSelectAll={onSelectAll}
      />
      <p className="text-sm text-muted-foreground">
        O período vale para orçamentos, fechados, gerado, pendente e recebido. Taxa e revisão são valores gerais.
      </p>
      {failed ? <SellerLoadError message="Não foi possível carregar o período." onRetry={onRetry} /> : null}
      {numbersLoading && <span role="status" className="sr-only">Buscando indicadores do período</span>}
      <section aria-busy={numbersLoading || undefined} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SellerKpiCard label="Taxa atual" hint="Total" value={sellerPercent(projection.rateBps)} icon={SELLER_RATE_ICON.icon} iconClass={SELLER_RATE_ICON.iconClass} />
        {periodCards(["requests", "closed"], report, numbersLoading)}
        <SellerKpiCard
          label="Conversão"
          value={report ? sellerQuotesPerClose(report.requests, report.closed) : "—"}
          icon={SELLER_CONVERSION_ICON.icon}
          iconClass={SELLER_CONVERSION_ICON.iconClass}
          loading={numbersLoading}
        />
        {periodCards(["pending", "paid"], report, numbersLoading)}
        <SellerKpiCard
          label="Revisão"
          hint="Total"
          value={sellerMoney(projection.summary.review)}
          icon={SELLER_REVIEW_ICON.icon}
          iconClass={SELLER_REVIEW_ICON.iconClass}
        />
        {periodCards(["generated"], report, numbersLoading)}
      </section>
      {projection.items.some((item) => item.rateOrigin) && <section className="grid gap-3 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Comissão dos orçamentos recentes</h2>
        <ul className="grid gap-2 text-sm">
          {projection.items.filter((item) => item.rateOrigin).map((item) => <li key={item.ref} className="flex flex-wrap justify-between gap-2">
            <span>{item.event} · {item.date.split("-").reverse().join("/")}</span>
            <span>{item.closed ? "Taxa aplicada" : "Taxa estimada"} {sellerPercent(item.rateBps)} · {sellerRateOrigin(item.rateOrigin)}</span>
          </li>)}
        </ul>
      </section>}
    </div>
  );
}

export default function SellerOverview() {
  const navigate = useNavigate();
  const location = useLocation();
  const { venueId = "" } = useParams<{ venueId: string }>();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState<number | null>(() => new Date().getMonth() + 1);
  const [projection, setProjection] = useState<PortalProjection | null>(null);
  const [report, setReport] = useState<SellerReport | null>(null);
  const [numbersLoading, setNumbersLoading] = useState(true);
  const [overviewFailed, setOverviewFailed] = useState(false);
  const [periodFailed, setPeriodFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const stored = sellerSpaceAccess(venueId);
    if (!stored) {
      navigate(sellerLoginTarget(location.pathname + location.search), { replace: true });
      return;
    }
    let stopped = false;
    setOverviewFailed(false);
    void loadSellerSpace(stored, "/overview", readSellerOverview).then((value) => {
      if (stopped) return;
      if (value === "space-denied") {
        navigate("/vendedor", { replace: true, state: { unavailableSpace: true } });
        return;
      }
      if (value === "denied") {
        clearSellerSession();
        navigate(sellerLoginTarget(location.pathname + location.search), { replace: true });
        return;
      }
      setProjection(value);
    }).catch(() => {
      if (stopped) return;
      setOverviewFailed(true);
    });
    return () => { stopped = true; };
  }, [location.pathname, location.search, navigate, reload, venueId]);

  useEffect(() => {
    const stored = sellerSpaceAccess(venueId);
    if (!stored) {
      navigate(sellerLoginTarget(location.pathname + location.search), { replace: true });
      return;
    }
    let stopped = false;
    setNumbersLoading(true);
    setPeriodFailed(false);
    const monthValue = month === null ? "" : String(month).padStart(2, "0");
    void loadSellerSpace(stored, `/reports?${sellerReportQuery(String(year), monthValue)}`, (session) => readSellerReport(session, String(year), monthValue)).then((value) => {
      if (stopped) return;
      if (value === "space-denied") {
        navigate("/vendedor", { replace: true, state: { unavailableSpace: true } });
        return;
      }
      if (value === "denied") {
        clearSellerSession();
        navigate(sellerLoginTarget(location.pathname + location.search), { replace: true });
        return;
      }
      if (value === "error") {
        setPeriodFailed(true);
        setNumbersLoading(false);
        return;
      }
      setReport(value);
      setNumbersLoading(false);
    }).catch(() => {
      if (stopped) return;
      setPeriodFailed(true);
      setNumbersLoading(false);
    });
    return () => { stopped = true; };
  }, [location.pathname, location.search, month, navigate, reload, venueId, year]);

  const showSkeleton = !projection && !overviewFailed;

  return (
    <SellerMarketplaceLayout title="Visão geral" subtitle="Seus orçamentos e comissões"
      action={projection && <SellerCopyIndication projection={projection} />}>
      {showSkeleton ? <SellerOverviewSkeleton /> : !projection ? (
        <SellerLoadError message="Não foi possível carregar a visão geral." onRetry={() => setReload((value) => value + 1)} />
      ) : (
        <div className="space-y-6">
          <SellerOverviewView
            projection={projection}
            report={report}
            year={year}
            month={month}
            numbersLoading={numbersLoading}
            failed={periodFailed}
            onYearChange={setYear}
            onMonthChange={setMonth}
            onSelectAll={() => setMonth(null)}
            onRetry={() => setReload((value) => value + 1)}
          />
          <Button asChild variant="outline" className="w-fit">
            <Link to={`/vendedor/${encodeURIComponent(venueId)}/comissoes`}>Ver comissões</Link>
          </Button>
        </div>
      )}
    </SellerMarketplaceLayout>
  );
}
