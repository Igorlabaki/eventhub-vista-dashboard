import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Calendar, CreditCard, Percent, Trophy, Wallet } from "lucide-react";
import { useReportCommercialAnalysis } from "@/hooks/venue/queries/venueReportBlocks";
import { CommercialAnalysisData, CommercialDimension, CommercialSegment } from "@/types/venue";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReportMetricCard } from "./ReportsChartCard";
import { ReportBlock } from "./ReportBlock";
import { SeriesToggle } from "./SlidingSelection";
import { formatCommercialRate, reportSpanLabel, UNAVAILABLE_LABEL } from "./report-blocks";

const DIMENSIONS: { value: CommercialDimension; label: string }[] = [
  { value: "category", label: "Categoria" },
  { value: "channel", label: "Canal" },
  { value: "weekday", label: "Dia da semana" },
  { value: "guests", label: "Convidados" },
  { value: "price", label: "Preço" },
  { value: "leadTime", label: "Antecedência" },
  { value: "discount", label: "Desconto" },
  { value: "duration", label: "Duração" },
  { value: "services", label: "Serviços" },
];

type SortKey = "label" | "proposals" | "closed" | "conversion" | "quoteTicket" | "closedTicket" | "contractedRevenue";

function money(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return UNAVAILABLE_LABEL;
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function subtitleFor(dimension: CommercialDimension, data: CommercialAnalysisData | undefined, span: string): string {
  if (dimension === "channel") return `Canal informado pelo cliente · orçamentos com data do evento em ${span}`;
  if (dimension === "leadTime") {
    const excluded = data?.leadTimeExcluded ?? 0;
    const extra = excluded > 0 ? ` · ${excluded} fora por evento anterior ao pedido` : "";
    return `Antecedência pela data de criação em São Paulo · pedidos criados em ${span}${extra}`;
  }
  if (dimension === "discount") return data?.discountNote ?? "Desconto vigente da proposta";
  if (dimension === "services") return `Serviços presentes no orçamento · um pedido pode entrar em várias linhas · ${span}`;
  return `Orçamentos e aprovações pela data prevista do evento em ${span}`;
}

function sortRows(rows: CommercialSegment[], key: SortKey, dir: "asc" | "desc"): CommercialSegment[] {
  const factor = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === "label") return a.label.localeCompare(b.label, "pt-BR") * factor;
    const left = a[key] ?? -1;
    const right = b[key] ?? -1;
    return (Number(left) - Number(right)) * factor;
  });
}

export function CommercialAnalysisView({
  data,
  isLoading,
  error,
  onRetry,
  year,
  month,
  dimension,
  onDimensionChange,
}: {
  data: CommercialAnalysisData | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  year: number;
  month: number | null;
  dimension: CommercialDimension;
  onDimensionChange: (dimension: CommercialDimension) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("proposals");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const span = reportSpanLabel(year, month);
  const rows = data?.dimensions[dimension] ?? [];
  const sorted = useMemo(() => sortRows(rows, sortKey, sortDir), [rows, sortKey, sortDir]);
  const previous = data?.summary.previous ?? null;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((current) => (current === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir(key === "label" ? "asc" : "desc");
    }
  };

  return (
    <div className="space-y-5">
      {data && (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <ReportMetricCard label="Orçamentos" value={String(data.summary.proposals)} icon={<Calendar className="h-5 w-5" aria-hidden />}>
          {previous && <p className="mt-2 text-xs text-slate-500">ano anterior: {previous.proposals}</p>}
        </ReportMetricCard>
        <ReportMetricCard label="Propostas aprovadas" value={String(data.summary.closed)} icon={<Trophy className="h-5 w-5" aria-hidden />}>
          {previous && <p className="mt-2 text-xs text-slate-500">ano anterior: {previous.closed}</p>}
        </ReportMetricCard>
        <ReportMetricCard label="Conversão" value={formatCommercialRate(data.summary.conversion)} icon={<Percent className="h-5 w-5" aria-hidden />} accent>
          {previous && <p className="mt-2 text-xs text-slate-500">ano anterior: {formatCommercialRate(previous.conversion)}</p>}
        </ReportMetricCard>
        <ReportMetricCard label="Ticket dos orçamentos" value={money(data.summary.quoteTicket)} icon={<CreditCard className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Ticket aprovado" value={money(data.summary.closedTicket)} icon={<CreditCard className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Receita contratada" value={money(data.summary.contractedRevenue)} icon={<Wallet className="h-5 w-5" aria-hidden />}>
          {previous && <p className="mt-2 text-xs text-slate-500">ano anterior: {money(previous.contractedRevenue)}</p>}
        </ReportMetricCard>
      </div>
      )}

      <ReportBlock
        icon={BarChart3}
        title="Análise comercial"
        subtitle={subtitleFor(dimension, data, span)}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        isEmpty={!!data && rows.length === 0}
        actions={(
          <div className="max-w-full overflow-x-auto">
            <SeriesToggle
              label="Dimensão da análise"
              value={dimension}
              onChange={onDimensionChange}
              options={DIMENSIONS}
            />
          </div>
        )}
      >
        {data && (
          <div className="space-y-5">
            {dimension === "channel" && (
              <p className="text-sm text-slate-500">A origem é o canal declarado no orçamento, não o investimento em anúncio.</p>
            )}
            {dimension === "guests" && data.capacity && (
              <p className="text-sm text-slate-500">Capacidade cadastrada: {data.capacity.maxGuest} convidados.</p>
            )}
            <div className="w-full overflow-x-auto" tabIndex={0}>
            <div className="h-72 w-full" style={{ minWidth: Math.min(1800, sorted.length * 120 + 60) }} role="img" aria-label={`Barras de ${DIMENSIONS.find((item) => item.value === dimension)?.label}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sorted.map((row) => ({ name: row.label, propostas: row.proposals, conversao: row.conversion === null ? null : row.conversion * 100 }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} angle={-20} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar isAnimationActive={false} dataKey="propostas" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            </div>
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  {([
                    ["label", "Segmento"],
                    ["proposals", "Orçamentos"],
                    ["closed", "Fechados"],
                    ["conversion", "Conversão"],
                    ["quoteTicket", "Ticket orçamento"],
                    ["closedTicket", "Ticket fechado"],
                    ["contractedRevenue", "Receita"],
                  ] as [SortKey, string][]).map(([key, label]) => (
                    <TableHead key={key} className={key === "label" ? "" : "text-right"}>
                      <button type="button" className="font-semibold" onClick={() => toggleSort(key)}>
                        {label}
                      </button>
                    </TableHead>
                  ))}
                  {dimension === "services" && <TableHead>Tipo</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell>{row.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.proposals}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.closed}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCommercialRate(row.conversion)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(row.quoteTicket)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(row.closedTicket)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(row.contractedRevenue)}</TableCell>
                    {dimension === "services" && (
                      <TableCell>{row.required ? "Obrigatório" : "Opcional"}</TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </ReportBlock>
    </div>
  );
}

export function CommercialAnalysisReport({ venueId, year, month }: { venueId: string; year: number; month: number | null }) {
  const [dimension, setDimension] = useState<CommercialDimension>("category");
  const query = useReportCommercialAnalysis(venueId, year, month ?? undefined);
  return (
    <CommercialAnalysisView
      data={query.data}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => { void query.refetch(); }}
      year={year}
      month={month}
      dimension={dimension}
      onDimensionChange={setDimension}
    />
  );
}
