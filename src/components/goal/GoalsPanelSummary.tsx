import { ErrorFeedback } from "@/components/ui/error-feedback";
import { Calendar, GraduationCap, Shield, Tag, Target } from "lucide-react";
import {
  EMPTY_PANEL_LABEL,
  annualGoalTotal,
  formatPanelMoney,
  isCountConfigured,
  isMinimumConfigured,
  panelBlockState,
  resolveCurrentPrice,
  type PanelBlockState,
  type PanelGoalAmount,
  type PanelPriceSource,
} from "./goals-panel-metrics";

interface GoalsPanelSummaryProps {
  venueLoading: boolean;
  venueError: string | null;
  venue: (PanelPriceSource & { minimumPrice?: number | null }) | null;
  goalsLoading: boolean;
  goalsError: string | null;
  goals: readonly PanelGoalAmount[];
  feesLoading: boolean;
  feesError: string | null;
  surchargeCount: number;
  discountCount: number;
  catalog?: {
    loading: boolean;
    error: string | null;
    price: { label: string; value: number } | null;
    minimumPrice: number | null;
  } | null;
}

export function GoalsPanelSummary({
  venueLoading,
  venueError,
  venue,
  goalsLoading,
  goalsError,
  goals,
  feesLoading,
  feesError,
  surchargeCount,
  discountCount,
  catalog,
}: GoalsPanelSummaryProps) {
  const venuePrice = resolveCurrentPrice(venue);
  const price = catalog ? (catalog.price ? { label: catalog.price.label, price: catalog.price.value } : null) : venuePrice;
  const priceError = catalog ? catalog.error : venueError;
  const minimumPrice = catalog ? catalog.minimumPrice : venue?.minimumPrice;
  const annual = annualGoalTotal(goals);
  const priceState = panelBlockState({
    isLoading: catalog ? catalog.loading : venueLoading,
    error: priceError,
    hasData: price !== null,
  });
  const annualState = panelBlockState({
    isLoading: goalsLoading,
    error: goalsError,
    hasData: annual !== null,
  });
  const surchargeState = panelBlockState({
    isLoading: feesLoading,
    error: feesError,
    hasData: isCountConfigured(surchargeCount),
  });
  const discountState = panelBlockState({
    isLoading: feesLoading,
    error: feesError,
    hasData: isCountConfigured(discountCount),
  });
  const minimumState = panelBlockState({
    isLoading: catalog ? catalog.loading : venueLoading,
    error: priceError,
    hasData: isMinimumConfigured(minimumPrice),
  });

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <SummaryCard
        icon={Calendar}
        label={price ? price.label : "Preço atual"}
        state={priceState}
        error={priceError}
        value={price ? formatPanelMoney(price.price) : ""}
      />
      <SummaryCard
        icon={Target}
        label="Meta anual"
        state={annualState}
        error={goalsError}
        value={annual === null ? "" : formatPanelMoney(annual)}
      />
      <SummaryCard
        icon={GraduationCap}
        label="Adicionais ativos"
        state={surchargeState}
        error={feesError}
        value={String(surchargeCount)}
      />
      <SummaryCard
        icon={Tag}
        label="Descontos ativos"
        state={discountState}
        error={feesError}
        value={String(discountCount)}
      />
      <SummaryCard
        icon={Shield}
        label="Mínimo padrão"
        state={minimumState}
        error={priceError}
        value={isMinimumConfigured(minimumPrice) ? formatPanelMoney(minimumPrice!) : ""}
      />
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  state,
  error,
  value,
}: {
  icon: typeof Calendar;
  label: string;
  state: PanelBlockState;
  error: string | null;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-white px-5 py-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        {state === "loading" ? (
          <div className="mt-1 h-7 w-24 animate-pulse rounded bg-muted" />
        ) : state === "error" ? (
          <ErrorFeedback fallback={error || "Não foi possível carregar o indicador."} />
        ) : state === "empty" ? (
          <p className="text-sm text-muted-foreground">{EMPTY_PANEL_LABEL}</p>
        ) : (
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        )}
      </div>
    </div>
  );
}
