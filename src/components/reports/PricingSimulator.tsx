import { useMemo, useState } from "react";
import { CreditCard, Percent, Target, Wallet } from "lucide-react";
import { SimulatorBaselineData } from "@/types/venue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";
import { PricingBase, projectPricing } from "@/lib/simulator-pricing";
import { ReportMetricCard } from "./ReportsChartCard";
import { ReportBlock } from "./ReportBlock";
import { SeriesToggle } from "./SlidingSelection";
import { UNAVAILABLE_LABEL } from "./report-blocks";

export interface PricingParams {
  base: PricingBase;
  currentPrice: number | null;
  currentEvents: number | null;
  projectedEvents: number | null;
  changePercent: number | null;
  variableCost: number | null;
  fixedCosts: number | null;
  targetMargin: number | null;
}

function money(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return UNAVAILABLE_LABEL;
  return formatCurrency(value);
}

function numberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

export function pricingParamsFromBaseline(data: SimulatorBaselineData): PricingParams {
  const emptyHistory = data.warnings.includes("NO_HISTORY") || data.history.closed === 0;
  return {
    base: "ticket",
    currentPrice: emptyHistory ? null : data.history.closedTicket,
    currentEvents: emptyHistory ? null : data.history.closed,
    projectedEvents: emptyHistory ? null : data.history.closed,
    changePercent: 0,
    variableCost: null,
    fixedCosts: data.warnings.includes("NO_EXPENSES") ? null : data.expenses.total,
    targetMargin: null,
  };
}

export function PricingSimulatorView({
  data,
  params: paramsProp,
  onParamsChange,
}: {
  data: SimulatorBaselineData;
  params?: PricingParams;
  onParamsChange?: (params: PricingParams) => void;
}) {
  const seeded = useMemo(() => pricingParamsFromBaseline(data), [data]);
  const [internal, setInternal] = useState<PricingParams>(seeded);
  const params = paramsProp ?? internal;
  const setParams = (next: PricingParams) => {
    if (onParamsChange) onParamsChange(next);
    else setInternal(next);
  };

  const projection = projectPricing({
    ...params,
    totalCost: params.fixedCosts !== null && params.variableCost !== null && params.projectedEvents !== null
      ? params.fixedCosts + params.variableCost * params.projectedEvents
      : params.fixedCosts,
  });

  const switchBase = (base: PricingBase) => {
    const emptyHistory = data.warnings.includes("NO_HISTORY") || data.history.closed === 0;
    setParams({
      ...params,
      base,
      currentPrice: emptyHistory
        ? params.currentPrice
        : base === "rental"
          ? data.history.rentalTicket
          : data.history.closedTicket,
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ReportMetricCard label="Ticket contratado" value={money(data.history.closedTicket)} icon={<CreditCard className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Locação média" value={money(data.history.rentalTicket)} icon={<CreditCard className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Eventos fechados" value={String(data.history.closed)} icon={<Target className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Receita contratada" value={money(data.history.contractedRevenue)} icon={<Wallet className="h-5 w-5" aria-hidden />} />
      </div>

      {data.prices && (
        <ReportBlock
          icon={CreditCard}
          title="Preço de tabela"
          subtitle="Catálogo e categorias de locação deste espaço"
          isLoading={false}
          error={null}
          onRetry={() => undefined}
          isEmpty={false}
        >
          <div className="space-y-2 text-sm text-slate-600">
            <p>Modelo: {data.prices.pricingModel}</p>
            <p>Diária: {money(data.prices.pricePerDay)}</p>
            <p>Por pessoa: {money(data.prices.pricePerPerson)}</p>
            {data.prices.rentalCategories.map((category) => (
              <p key={category.name}>{category.name}: {(category.rateCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · {category.unit}</p>
            ))}
            {data.prices.weekday && (
              <p>Dia da semana disponível para {data.prices.weekday.length} categorias.</p>
            )}
          </div>
        </ReportBlock>
      )}

      <ReportBlock
        icon={Percent}
        title="Precificação"
        subtitle={`${projection.priceLabel} · ${projection.revenueLabel}`}
        isLoading={false}
        error={null}
        onRetry={() => undefined}
        isEmpty={false}
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <SeriesToggle<PricingBase>
              label="Base de preço"
              value={params.base}
              onChange={switchBase}
              options={[
                { value: "ticket", label: "Ticket" },
                { value: "rental", label: "Locação" },
              ]}
            />
            <Button type="button" variant="outline" onClick={() => setParams(pricingParamsFromBaseline(data))}>
              Restaurar
            </Button>
          </div>
        )}
      >
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm text-slate-600">
              <span>{projection.priceLabel}</span>
              <Input
                inputMode="decimal"
                value={params.currentPrice ?? ""}
                onChange={(event) => setParams({ ...params, currentPrice: numberOrNull(event.target.value) })}
                aria-label={projection.priceLabel}
              />
            </label>
            <label className="space-y-1 text-sm text-slate-600">
              <span>Eventos atuais</span>
              <Input
                inputMode="decimal"
                value={params.currentEvents ?? ""}
                onChange={(event) => setParams({ ...params, currentEvents: numberOrNull(event.target.value) })}
                aria-label="Eventos atuais"
              />
            </label>
            <label className="space-y-1 text-sm text-slate-600">
              <span>Eventos projetados</span>
              <Input
                inputMode="decimal"
                value={params.projectedEvents ?? ""}
                onChange={(event) => setParams({ ...params, projectedEvents: numberOrNull(event.target.value) })}
                aria-label="Eventos projetados"
              />
            </label>
            <div className="space-y-2">
              <p className="text-sm text-slate-600">Reajuste {params.changePercent === null ? UNAVAILABLE_LABEL : `${Math.round(params.changePercent * 100)}%`}</p>
              <Slider
                min={-50}
                max={50}
                step={1}
                value={[Math.round((params.changePercent ?? 0) * 100)]}
                onValueChange={([value]) => setParams({ ...params, changePercent: value / 100 })}
                aria-label="Reajuste"
              />
            </div>
            <label className="space-y-1 text-sm text-slate-600">
              <span>Custo variável</span>
              <Input
                inputMode="decimal"
                value={params.variableCost ?? ""}
                onChange={(event) => setParams({ ...params, variableCost: numberOrNull(event.target.value) })}
                aria-label="Custo variável"
              />
            </label>
            <label className="space-y-1 text-sm text-slate-600">
              <span>Custos fixos</span>
              <Input
                inputMode="decimal"
                value={params.fixedCosts ?? ""}
                onChange={(event) => setParams({ ...params, fixedCosts: numberOrNull(event.target.value) })}
                aria-label="Custos fixos"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ReportMetricCard label="Novo preço" value={money(projection.newPrice)} icon={<CreditCard className="h-5 w-5" aria-hidden />} accent />
            <ReportMetricCard label={projection.revenueLabel} value={money(projection.projectedRevenue)} icon={<Wallet className="h-5 w-5" aria-hidden />} />
            <ReportMetricCard label="Eventos para manter receita" value={projection.eventsToKeepRevenue === null ? UNAVAILABLE_LABEL : String(projection.eventsToKeepRevenue)} icon={<Target className="h-5 w-5" aria-hidden />} />
            <ReportMetricCard
              label="Ponto de equilíbrio"
              value={projection.breakEvenViable === false ? "inviável" : projection.breakEvenEvents === null ? UNAVAILABLE_LABEL : String(projection.breakEvenEvents)}
              icon={<Percent className="h-5 w-5" aria-hidden />}
            />
          </div>

          {projection.priceForMarginRefused && <p className="text-sm text-red-600">{projection.priceForMarginRefused}</p>}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Preço</TableHead>
                <TableHead className="text-right">Eventos</TableHead>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead>Leitura</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projection.sensitivity.map((cell) => (
                <TableRow key={`${cell.price}-${cell.events}`}>
                  <TableCell>{money(cell.price)}</TableCell>
                  <TableCell className="text-right tabular-nums">{cell.events}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(cell.revenue)}</TableCell>
                  <TableCell>{cell.label}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {projection.highlights.map((item) => (
            <p key={item} className="text-sm text-slate-500">{item}</p>
          ))}
        </div>
      </ReportBlock>
    </div>
  );
}
