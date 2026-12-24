import { useEffect, useMemo, useState } from "react";
import { useReportSimulatorBaseline } from "@/hooks/venue/queries/venueReportBlocks";
import { SimulatorPeriodKind } from "@/types/venue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GrowthParams, GrowthSimulatorView, growthParamsFromBaseline } from "./GrowthSimulator";
import { PricingParams, PricingSimulatorView, pricingParamsFromBaseline } from "./PricingSimulator";
import { SeriesToggle } from "./SlidingSelection";
import { ReportBlock } from "./ReportBlock";
import { TrendingUp } from "lucide-react";


type SimulatorTool = "growth" | "pricing";

export function SimulatorsReport({
  venueId,
  year,
  month,
}: {
  venueId: string;
  year: number;
  month: number | null;
}) {
  const [period, setPeriod] = useState<SimulatorPeriodKind>(month ? "month" : "year");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tool, setTool] = useState<SimulatorTool>("growth");
  const [growthParams, setGrowthParams] = useState<GrowthParams | null>(null);
  const [pricingParams, setPricingParams] = useState<PricingParams | null>(null);

  const query = useReportSimulatorBaseline(venueId, {
    period,
    year,
    month: period === "month" ? month ?? undefined : undefined,
    from: period === "custom" ? from : undefined,
    to: period === "custom" ? to : undefined,
  });

  useEffect(() => {
    setPeriod(month ? "month" : "year");
  }, [year, month]);

  useEffect(() => {
    if (!query.data) return;
    setGrowthParams(growthParamsFromBaseline(query.data));
    setPricingParams(pricingParamsFromBaseline(query.data));
  }, [query.data]);

  const periodReady = period !== "custom" || (from.length === 10 && to.length === 10);
  const data = query.data;
  const growth = useMemo(() => growthParams ?? (data ? growthParamsFromBaseline(data) : null), [growthParams, data]);
  const pricing = useMemo(() => pricingParams ?? (data ? pricingParamsFromBaseline(data) : null), [pricingParams, data]);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Simuladores</h2>
            <p className="text-sm text-slate-500">A base histórica e o horizonte projetado são períodos distintos. A simulação não grava dado real.</p>
          </div>
          <SeriesToggle<SimulatorTool>
            label="Ferramenta"
            value={tool}
            onChange={setTool}
            options={[
              { value: "growth", label: "Crescimento" },
              { value: "pricing", label: "Precificação" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <SeriesToggle<SimulatorPeriodKind>
            label="Recorte da base"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "year", label: "Ano" },
              { value: "month", label: "Mês" },
              { value: "last12", label: "Últimos 12 meses" },
              { value: "custom", label: "Personalizado" },
            ]}
          />
          {period === "custom" && (
            <>
              <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Início do intervalo" />
              <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Fim do intervalo" />
              <Button type="button" variant="outline" onClick={() => { void query.refetch(); }}>Aplicar</Button>
            </>
          )}
        </div>
      </section>

      {(query.isPending && periodReady) || query.error ? (
        <ReportBlock
          icon={TrendingUp}
          title="Base histórica"
          subtitle="Carregando o recorte autenticado"
          isLoading={query.isPending && periodReady}
          error={query.error}
          onRetry={() => { void query.refetch(); }}
          isEmpty={false}
        >
          {null}
        </ReportBlock>
      ) : null}

      {data && tool === "growth" && growth && (
        <GrowthSimulatorView data={data} params={growth} onParamsChange={setGrowthParams} />
      )}
      {data && tool === "pricing" && pricing && (
        <PricingSimulatorView data={data} params={pricing} onParamsChange={setPricingParams} />
      )}
    </div>
  );
}
