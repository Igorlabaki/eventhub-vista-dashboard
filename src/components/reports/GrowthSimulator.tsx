import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Calendar, CreditCard, Percent, Target, TrendingUp, Wallet } from "lucide-react";
import { SimulatorBaselineData } from "@/types/venue";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { formatCurrency } from "@/lib/utils";
import {
  applyGrowthScenario,
  GrowthInput,
  GrowthScenarioKey,
  projectGrowth,
  scaleGrowthHorizon,
  solveGrowthGoal,
} from "@/lib/simulator-growth";
import { ReportMetricCard } from "./ReportsChartCard";
import { ReportBlock } from "./ReportBlock";
import { SeriesToggle } from "./SlidingSelection";
import { formatRate, UNAVAILABLE_LABEL } from "./report-blocks";

export type GrowthHorizon = "month" | "quarter" | "semester" | "year";

export interface GrowthParams {
  proposals: number | null;
  conversion: number | null;
  ticket: number | null;
  fixedExpenses: number | null;
  variablePerEvent: number | null;
  otherExpenses: number | null;
  eventCapacity: number | null;
  horizon: GrowthHorizon;
  goal: number | null;
}

const HORIZON_MONTHS: Record<GrowthHorizon, number> = {
  month: 1,
  quarter: 3,
  semester: 6,
  year: 12,
};

function money(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return UNAVAILABLE_LABEL;
  return formatCurrency(value);
}

function numberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

export function growthParamsFromBaseline(data: SimulatorBaselineData): GrowthParams {
  const emptyHistory = data.warnings.includes("NO_HISTORY") || data.history.proposals === 0;
  return {
    proposals: emptyHistory ? null : data.history.proposals,
    conversion: emptyHistory ? null : data.history.conversion,
    ticket: emptyHistory ? null : data.history.closedTicket,
    fixedExpenses: data.warnings.includes("NO_EXPENSES") ? null : data.expenses.recurring,
    variablePerEvent: null,
    otherExpenses: data.warnings.includes("NO_EXPENSES") ? null : data.expenses.sporadic,
    eventCapacity: null,
    horizon: "year",
    goal: null,
  };
}

function toGrowthInput(params: GrowthParams, baseline: SimulatorBaselineData): GrowthInput {
  const scaled = scaleGrowthHorizon({
    proposals: params.proposals,
    conversion: params.conversion,
    ticket: params.ticket,
    fixedExpenses: params.fixedExpenses,
    variablePerEvent: params.variablePerEvent,
    otherExpenses: params.otherExpenses,
    eventCapacity: params.eventCapacity,
    historicalRevenue: baseline.history.contractedRevenue,
  }, HORIZON_MONTHS[params.horizon], baseline.period.months || 12);
  return scaled;
}

function Field({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  suffix?: string;
}) {
  return (
    <label className="space-y-1 text-sm text-slate-600">
      <span>{label}</span>
      <div className="flex items-center gap-2">
        <Input
          inputMode="decimal"
          value={value ?? ""}
          onChange={(event) => onChange(numberOrNull(event.target.value))}
          aria-label={label}
        />
        {suffix && <span className="text-xs text-slate-400">{suffix}</span>}
      </div>
    </label>
  );
}

export function GrowthSimulatorView({
  data,
  params: paramsProp,
  onParamsChange,
}: {
  data: SimulatorBaselineData;
  params?: GrowthParams;
  onParamsChange?: (params: GrowthParams) => void;
}) {
  const seeded = useMemo(() => growthParamsFromBaseline(data), [data]);
  const [internal, setInternal] = useState<GrowthParams>(seeded);
  const params = paramsProp ?? internal;
  const setParams = (next: GrowthParams) => {
    if (onParamsChange) onParamsChange(next);
    else setInternal(next);
  };

  const projection = projectGrowth(toGrowthInput(params, data));
  const goal = solveGrowthGoal({
    goal: params.goal,
    proposals: params.proposals,
    conversion: params.conversion,
    ticket: params.ticket,
    eventCapacity: params.eventCapacity,
  });
  const manual = data.warnings.includes("NO_HISTORY") || data.history.proposals === 0;
  const chart = [
    { name: "Histórico", receita: data.history.contractedRevenue },
    { name: "Projetado", receita: projection.revenue ?? 0 },
  ];

  const applyScenario = (scenario: GrowthScenarioKey) => {
    const next = applyGrowthScenario({
      proposals: params.proposals,
      conversion: params.conversion,
      ticket: params.ticket,
    }, scenario);
    setParams({
      ...params,
      proposals: next.proposals ?? null,
      conversion: next.conversion ?? null,
      ticket: next.ticket ?? null,
    });
  };

  return (
    <div className="space-y-5">
      {data.warnings.includes("INCOMPLETE_PERIOD") && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Período incompleto</AlertTitle>
          <AlertDescription>
            A base histórica ainda não fechou ou a casa começou depois do início do recorte. Não compare este parcial com um ano cheio sem esse aviso.
          </AlertDescription>
        </Alert>
      )}

      {manual && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Sem histórico neste recorte</AlertTitle>
          <AlertDescription>
            Preencha orçamentos, conversão e ticket à mão. A simulação não inventa valor.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ReportMetricCard label="Orçamentos da base" value={manual ? UNAVAILABLE_LABEL : String(data.history.proposals)} icon={<Calendar className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Conversão da base" value={formatRate(data.history.conversion)} icon={<Percent className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Ticket dos fechados" value={money(data.history.closedTicket)} icon={<CreditCard className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Receita contratada" value={money(data.history.contractedRevenue)} icon={<Wallet className="h-5 w-5" aria-hidden />} />
      </div>

      <ReportBlock
        icon={TrendingUp}
        title="Crescimento"
        subtitle={`Base ${data.period.label} · horizonte projetado distinto da base histórica`}
        isLoading={false}
        error={null}
        onRetry={() => undefined}
        isEmpty={false}
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <SeriesToggle<GrowthHorizon>
              label="Horizonte projetado"
              value={params.horizon}
              onChange={(horizon) => setParams({ ...params, horizon })}
              options={[
                { value: "month", label: "Mês" },
                { value: "quarter", label: "Trimestre" },
                { value: "semester", label: "Semestre" },
                { value: "year", label: "Ano" },
              ]}
            />
            <Button type="button" variant="outline" onClick={() => setParams(growthParamsFromBaseline(data))}>
              Restaurar
            </Button>
          </div>
        )}
      >
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Orçamentos" value={params.proposals} onChange={(proposals) => setParams({ ...params, proposals })} />
            <div className="space-y-2">
              <p className="text-sm text-slate-600">Conversão {params.conversion === null ? UNAVAILABLE_LABEL : formatRate(params.conversion)}</p>
              <Slider
                min={0}
                max={100}
                step={1}
                value={[Math.round((params.conversion ?? 0) * 100)]}
                onValueChange={([value]) => setParams({ ...params, conversion: value / 100 })}
                aria-label="Conversão"
              />
            </div>
            <Field label="Ticket contratado" value={params.ticket} onChange={(ticket) => setParams({ ...params, ticket })} suffix="R$" />
            <Field label="Capacidade de eventos" value={params.eventCapacity} onChange={(eventCapacity) => setParams({ ...params, eventCapacity })} />
            <Field label="Despesas fixas" value={params.fixedExpenses} onChange={(fixedExpenses) => setParams({ ...params, fixedExpenses })} suffix="R$" />
            <Field label="Custo variável por evento" value={params.variablePerEvent} onChange={(variablePerEvent) => setParams({ ...params, variablePerEvent })} suffix="R$" />
            <Field label="Outras despesas" value={params.otherExpenses} onChange={(otherExpenses) => setParams({ ...params, otherExpenses })} suffix="R$" />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => applyScenario("conservative")}>Conservador</Button>
            <Button type="button" variant="outline" onClick={() => applyScenario("moderate")}>Moderado</Button>
            <Button type="button" variant="outline" onClick={() => applyScenario("aggressive")}>Agressivo</Button>
          </div>

          {projection.capacityExceeded && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Capacidade excedida</AlertTitle>
              <AlertDescription>
                O potencial passa da capacidade informada. A receita usa só os eventos realizáveis.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ReportMetricCard label="Eventos projetados" value={projection.projectedEvents === null ? UNAVAILABLE_LABEL : String(projection.projectedEvents)} icon={<Target className="h-5 w-5" aria-hidden />} accent />
            <ReportMetricCard label="Receita projetada" value={money(projection.revenue)} icon={<Wallet className="h-5 w-5" aria-hidden />} />
            <ReportMetricCard label="Resultado estimado" value={money(projection.result)} icon={<TrendingUp className="h-5 w-5" aria-hidden />} />
            <ReportMetricCard
              label="Crescimento"
              value={projection.growthPercent === null ? money(projection.growthAmount) : formatRate(projection.growthPercent)}
              icon={<Percent className="h-5 w-5" aria-hidden />}
            />
          </div>

          <p className="text-sm text-slate-500">
            Margem: {projection.margin === null ? "n.a." : formatRate(projection.margin)}
            {" · "}
            Utilização: {projection.utilization === null ? UNAVAILABLE_LABEL : formatRate(projection.utilization)}
          </p>

          <div className="h-64 w-full" role="img" aria-label="Receita histórica e projetada">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="receita" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <Accordion type="single" collapsible>
            <AccordionItem value="meta">
              <AccordionTrigger>Quero atingir uma meta</AccordionTrigger>
              <AccordionContent className="space-y-3">
                <Field label="Meta de receita" value={params.goal} onChange={(goalValue) => setParams({ ...params, goal: goalValue })} suffix="R$" />
                {goal.refused && <p className="text-sm text-red-600">{goal.refused}</p>}
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <ReportMetricCard label="Eventos necessários" value={goal.events === null ? UNAVAILABLE_LABEL : String(goal.events)} icon={<Target className="h-5 w-5" aria-hidden />} />
                  <ReportMetricCard label="Conversão necessária" value={formatRate(goal.conversion)} icon={<Percent className="h-5 w-5" aria-hidden />} />
                  <ReportMetricCard label="Orçamentos necessários" value={goal.proposals === null ? UNAVAILABLE_LABEL : String(goal.proposals)} icon={<Calendar className="h-5 w-5" aria-hidden />} />
                  <ReportMetricCard label="Ticket necessário" value={money(goal.ticket)} icon={<CreditCard className="h-5 w-5" aria-hidden />} />
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </ReportBlock>
    </div>
  );
}
