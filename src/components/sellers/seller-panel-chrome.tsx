import type { ReactNode } from "react";
import { AlertCircle, ArrowLeftRight, BadgeCheck, CheckCircle2, ClipboardList, Clock, Percent, Wallet, type LucideIcon } from "lucide-react";
import { MonthYearNavigator } from "@/components/proposal/MonthYearNavigator";
import { Button } from "@/components/ui/button";
import { SellerLoading, SellerLoadingBar, SellerNoticeRowsSkeleton } from "./seller-loading";

export const SELLER_MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export function sellerMoney(cents: string): string {
  const value = BigInt(cents);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}R$ ${whole},${fraction}`;
}

export function sellerPercent(bps: number | null): string {
  if (bps === null) return "—";
  return `${(bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

export function sellerQuotesPerClose(requests: number, closed: number): string {
  if (closed <= 0) return "—";
  const tenths = Math.round((requests / closed) * 10);
  const whole = Math.trunc(tenths / 10);
  const fraction = Math.abs(tenths % 10);
  const text = fraction === 0 ? String(whole) : `${whole},${fraction}`;
  return `1 a cada ${text}`;
}

export function SellerPeriodFilter({
  year,
  month,
  onYearChange,
  onMonthChange,
  onSelectAll,
}: {
  year: number;
  month: number | null;
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
  onSelectAll: () => void;
}) {
  return (
    <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
      <MonthYearNavigator
        selectedYear={year}
        selectedMonth={month === null ? -1 : month - 1}
        monthNames={SELLER_MONTHS}
        onYearChange={onYearChange}
        onMonthChange={(monthIndex) => onMonthChange(monthIndex + 1)}
        onSelectAll={onSelectAll}
        allSelected={month === null}
        className="mb-0"
      />
    </div>
  );
}

export function SellerKpiCard({
  label,
  value,
  icon: Icon,
  iconClass,
  loading = false,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  iconClass: string;
  loading?: boolean;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between rounded-2xl border bg-white px-5 py-4 ${className ?? ""}`}>
      <div className="flex min-w-0 items-center gap-3">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
          <p className="text-2xl font-semibold tracking-tight">
            {loading ? <span aria-hidden="true" className="inline-block h-7 w-16 animate-pulse rounded-md bg-muted motion-reduce:animate-none" /> : value}
          </p>
        </div>
      </div>
    </div>
  );
}

export const SELLER_PERIOD_CARDS = [
  { key: "requests" as const, label: "Orçamentos", icon: ClipboardList, iconClass: "bg-violet-100 text-violet-600", money: false },
  { key: "closed" as const, label: "Fechados", icon: CheckCircle2, iconClass: "bg-emerald-100 text-emerald-600", money: false },
  { key: "generated" as const, label: "Gerado", icon: Wallet, iconClass: "bg-emerald-100 text-emerald-600", money: true },
  { key: "pending" as const, label: "Pendente", icon: Clock, iconClass: "bg-amber-100 text-amber-700", money: true },
  { key: "paid" as const, label: "Recebido", icon: BadgeCheck, iconClass: "bg-emerald-100 text-emerald-600", money: true },
];

export const SELLER_RATE_ICON = { icon: Percent, iconClass: "bg-violet-100 text-violet-600" };
export const SELLER_CONVERSION_ICON = { icon: ArrowLeftRight, iconClass: "bg-violet-100 text-violet-600" };
export const SELLER_REVIEW_ICON = { icon: AlertCircle, iconClass: "bg-violet-100 text-violet-600" };

export function SellerLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <span>{message}</span>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>Tentar de novo</Button>
    </div>
  );
}

export function SellerKpiSkeletonGrid({ count, columns = "xl:grid-cols-4" }: { count: number; columns?: string }) {
  return (
    <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${columns}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
          <SellerLoadingBar className="h-11 w-11 shrink-0 rounded-xl" />
          <div className="min-w-0 space-y-2">
            <SellerLoadingBar className="h-4 w-24" />
            <SellerLoadingBar className="h-7 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SellerOverviewSkeleton() {
  return (
    <div className="space-y-4">
      <SellerLoading label="Buscando dados da visão geral" className="space-y-4">
        <div className="space-y-3 rounded-3xl border bg-white p-5">
          <SellerLoadingBar className="h-6 w-28" />
          <SellerLoadingBar className="h-9 w-full rounded-full" />
        </div>
        <SellerKpiSkeletonGrid count={SELLER_PERIOD_CARDS.length + 3} />
      </SellerLoading>
    </div>
  );
}

export function SellerNoticesSkeleton() {
  return (
    <div className="space-y-4">
      <SellerKpiSkeletonGrid count={3} columns="xl:grid-cols-3" />
      <SellerNoticeRowsSkeleton label="Buscando notificações do espaço" count={4} />
    </div>
  );
}
