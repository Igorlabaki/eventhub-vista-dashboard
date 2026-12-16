import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Calendar, CheckCircle2, ClipboardList, Clock3, Layers, Percent, Search, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReportCategoryChart, ReportMetricCard } from "@/components/reports/ReportsChartCard";
import { buildCategorySlices } from "@/components/reports/report-metrics";
import { categoryLabel, formatRate } from "@/components/reports/report-blocks";
import { reportCivilLabel, sellerChartDates, type SellerReportTab, type SellerTabReport } from "@/lib/seller-report-tabs";
import { sellerRateOrigin } from "@/types/partner";
import { SellerKpiSkeletonGrid, SellerLoadError, sellerMoney } from "./seller-panel-chrome";
import { SellerLoading, SellerLoadingBar } from "./seller-loading";

const number = new Intl.NumberFormat("pt-BR");
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

const groups = {
  budgets: [{ key: "indicated", label: "Indicados", color: "#6d5ef5" }, { key: "approved", label: "Aprovados", color: "#059669" }],
  events: [{ key: "confirmed", label: "Confirmados", color: "#6d5ef5" }],
  commissions: [{ key: "generatedCents", label: "Gerada", color: "#6d5ef5" }, { key: "netReceivedCents", label: "Recebida líquida", color: "#059669" }],
};

type TrendRow = { date: string } & Record<string, string | number>;

function Trend({ title, period, series, fields, currency = false }: {
  title: string;
  period: SellerTabReport["period"];
  series: TrendRow[];
  fields: { key: string; label: string; color: string }[];
  currency?: boolean;
}) {
  const values = new Map(series.map((point) => [point.date, point]));
  const points = sellerChartDates(period).map((day) => ({
    ...day,
    ...Object.fromEntries(fields.map(({ key }) => {
      const value = Number(values.get(day.date)?.[key] ?? 0);
      return [key, currency ? value / 100 : value];
    })),
  }));
  const formatValue = (value: number) => currency ? money.format(value) : number.format(value);
  return (
    <section className="min-w-0 rounded-2xl border bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
          <BarChart3 className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          <p className="text-sm text-slate-500">{period.month === null ? "Por mês" : "Por dia"}</p>
        </div>
      </div>
      {series.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">Nenhum registro neste período.</p> : (
        <>
          <div className="h-72 w-full" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#eef0f6" />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis width={44} allowDecimals={currency} tickFormatter={(value) => compact.format(value)}
                  tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} />
                <ReferenceLine y={0} stroke="#cbd5e1" />
                <Tooltip formatter={(value: number) => formatValue(value)} />
                <Legend />
                {fields.map(({ key, label, color }) => (
                  <Bar key={key} dataKey={key} name={label} fill={color} radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-3 text-sm text-slate-600">
            <summary className="w-fit cursor-pointer text-violet-700">Ver dados do gráfico</summary>
            <table className="mt-2 w-full text-left">
              <thead><tr><th className="py-2">Período</th>{fields.map(({ key, label }) => <th key={key} className="py-2 text-right">{label}</th>)}</tr></thead>
              <tbody>{points.map((point) => (
                <tr key={point.date} className="border-t">
                  <th scope="row" className="py-1 font-normal">{point.label}</th>
                  {fields.map(({ key }) => <td key={key} className="py-1 text-right">{formatValue(Number(point[key]))}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}

function Categories({ categories, noun }: {
  categories: { category: string | null; count: number }[];
  noun: string;
}) {
  const slices = buildCategorySlices(categories.map(({ category, count }) => ({ key: category, count, amount: 0 })));
  return <ReportCategoryChart slices={slices} total={categories.reduce((sum, item) => sum + item.count, 0)}
    subtitle={`Distribuição de ${noun} no período`} noun={noun} />;
}

const statusLabels = {
  DUE: "A receber", ZERO: "Sem comissão", PAID: "Paga", VOID: "Cancelada", REVIEW: "Em revisão",
};
const kindLabels = { ACCRUAL: "Apuração", PAY: "Repasse", REVERSE: "Estorno" };

type CommissionData = NonNullable<Extract<SellerTabReport, { tab: "comissoes" }>["data"]>;

function Statement({ statement, onPage, hasPrevious }: {
  statement: CommissionData["statement"];
  onPage: (cursor?: string) => void;
  hasPrevious: boolean;
}) {
  return (
    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-800">Extrato de comissões</h2>
      {!statement.items.length ? <p className="py-8 text-center text-sm text-slate-500">Nenhum lançamento neste período.</p> : (
        <ul className="mt-3 divide-y">
          {statement.items.map((item) => (
            <li key={item.rowKey} className="grid gap-2 py-3 text-sm text-slate-600 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-slate-900">{kindLabels[item.kind]} · {categoryLabel(item.category)}</p>
                <p>{reportCivilLabel(item.date)} · Ref. {item.reference.slice(0, 8)}</p>
                <p>Base {sellerMoney(item.basisCents)} · Taxa {formatRate(item.rateBps / 10000)}{item.rateOrigin && ` · ${sellerRateOrigin(item.rateOrigin)}`}</p>
              </div>
              <div className="space-y-1 sm:text-right">
                <p className={`font-semibold ${item.kind === "REVERSE" ? "text-red-700" : "text-slate-900"}`}>{sellerMoney(item.amountCents)}</p>
                <p className={item.status === "REVIEW" ? "font-medium text-amber-700" : undefined}>{statusLabels[item.status]}</p>
                {item.endedDate && item.status === "VOID" && <p>Em {reportCivilLabel(item.endedDate)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {(hasPrevious || statement.nextCursor) && (
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="outline" size="sm" disabled={!hasPrevious} onClick={() => onPage()}>Anterior</Button>
          <Button variant="outline" size="sm" disabled={!statement.nextCursor}
            onClick={() => statement.nextCursor && onPage(statement.nextCursor)}>Próxima</Button>
        </div>
      )}
    </section>
  );
}

const cards = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

export function SellerReportsView({ report, onPage, hasPrevious = false }: {
  report: SellerTabReport;
  onPage: (cursor?: string) => void;
  hasPrevious?: boolean;
}) {
  if (!report.data) {
    return <p role="status" className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
      {report.status === "activation-unknown"
        ? "A data de início como vendedor neste espaço ainda precisa ser confirmada."
        : "O período selecionado é anterior ao início como vendedor neste espaço."}
    </p>;
  }
  if (report.tab === "orcamentos") {
    const { indicated, approved, conversionRate, series, categories } = report.data;
    return <div className="space-y-4">
      <div className={cards}>
        <ReportMetricCard label="Orçamentos indicados" value={number.format(indicated)} icon={<ClipboardList className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Orçamentos aprovados" value={number.format(approved)} icon={<CheckCircle2 className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Taxa de conversão" value={conversionRate === null ? "—" : formatRate(conversionRate)}
          accent icon={<Percent className="h-5 w-5" aria-hidden />} />
      </div>
      <Trend title="Evolução dos orçamentos" period={report.period} series={series} fields={groups.budgets} />
      <Categories categories={categories} noun="orçamentos" />
    </div>;
  }
  if (report.tab === "eventos") {
    const { confirmed, guestCount, categories, series, upcoming } = report.data;
    const [first, second] = categories;
    const top = !first ? "—" : first.count === second?.count ? "Categorias empatadas" : categoryLabel(first.category);
    return <div className="space-y-4">
      <div className={cards}>
        <ReportMetricCard label="Eventos confirmados" value={number.format(confirmed)} icon={<Calendar className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Convidados previstos" value={number.format(guestCount)} icon={<Users className="h-5 w-5" aria-hidden />} />
        <ReportMetricCard label="Categoria mais frequente" value={top} icon={<Layers className="h-5 w-5" aria-hidden />} />
      </div>
      <Trend title="Evolução dos eventos" period={report.period} series={series} fields={groups.events} />
      <Categories categories={categories} noun="eventos" />
      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-800">Próximos eventos do período</h2>
        {upcoming.length ? <ul className="mt-3 divide-y">{upcoming.map((item) => (
          <li key={item.reference} className="flex flex-wrap justify-between gap-2 py-3 text-sm text-slate-600">
            <span>{categoryLabel(item.category)} · Ref. {item.reference.slice(0, 8)}</span>
            <time dateTime={item.date}>{reportCivilLabel(item.date)}</time>
          </li>
        ))}</ul> : <p className="mt-3 text-sm text-slate-500">Nenhum evento futuro neste período.</p>}
      </section>
    </div>;
  }

  const { generatedCents, netReceivedCents, currentPendingCents, balanceAsOf, series, statement } = report.data;
  return <div className="space-y-4">
    <div className={cards}>
      <ReportMetricCard label="Gerada no período" value={sellerMoney(generatedCents)} icon={<Wallet className="h-5 w-5" aria-hidden />} />
      <ReportMetricCard label="Recebida no período" value={sellerMoney(netReceivedCents)} accent icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}>
        <p className="mt-2 text-xs text-slate-500">Valor líquido de estornos</p>
      </ReportMetricCard>
      <ReportMetricCard label="Saldo atual a receber" value={sellerMoney(currentPendingCents)} icon={<Clock3 className="h-5 w-5" aria-hidden />}>
        <p className="mt-2 text-xs text-slate-500">Posição em {reportCivilLabel(balanceAsOf)}</p>
      </ReportMetricCard>
    </div>
    <Trend title="Evolução das comissões" period={report.period} series={series} fields={groups.commissions} currency />
    <Statement statement={statement} onPage={onPage} hasPrevious={hasPrevious} />
  </div>;
}

const statementStatuses = [
  { value: "", label: "Todos os status" },
  { value: "DUE", label: "A receber" },
  { value: "PAID", label: "Paga" },
  { value: "REVIEW", label: "Em revisão" },
  { value: "VOID", label: "Cancelada" },
  { value: "ZERO", label: "Sem comissão" },
] as const;

export type SellerExtractFilters = { q: string; status: string; category: string };

function optionLabel(key: string) {
  return key === "NONE" ? categoryLabel(null) : categoryLabel(key);
}

export function SellerCommissionExtract({
  report, pending, failed, filters, hasPrevious, onFilters, onClear, onPage, onRetry,
}: {
  report: Extract<SellerTabReport, { tab: "comissoes" }> | null;
  pending: boolean;
  failed: boolean;
  filters: SellerExtractFilters;
  hasPrevious: boolean;
  onFilters: (filters: SellerExtractFilters) => void;
  onClear: () => void;
  onPage: (cursor?: string) => void;
  onRetry: () => void;
}) {
  if (pending) return <SellerReportPanelSkeleton tab="comissoes" />;
  if (failed || !report) return <SellerLoadError message="Não foi possível carregar as comissões." onRetry={onRetry} />;
  if (!report.data) {
    return <p role="status" className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
      {report.status === "activation-unknown"
        ? "A data de início como vendedor neste espaço ainda precisa ser confirmada."
        : "O período selecionado é anterior ao início como vendedor neste espaço."}
    </p>;
  }
  const { generatedCents, netReceivedCents, currentPendingCents, balanceAsOf, statement, categoryOptions } = report.data;
  const filtered = Boolean(filters.q.trim() || filters.status || filters.category);
  return <div className="space-y-4">
    <div className="rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input aria-label="Busca" value={filters.q} maxLength={100} placeholder="Evento ou referência"
            className="h-10 rounded-full bg-white pl-9"
            onChange={(event) => onFilters({ ...filters, q: event.target.value })} />
        </div>
        <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
          Categoria
          <select aria-label="Categoria" value={filters.category} className="bg-transparent pr-1 outline-none"
            onChange={(event) => onFilters({ ...filters, category: event.target.value })}>
            <option value="">Todas as categorias</option>
            {categoryOptions.map((option) => <option key={option.key} value={option.key}>{optionLabel(option.key)}</option>)}
          </select>
        </label>
        <label className="flex h-10 shrink-0 items-center gap-2 rounded-full border bg-white px-3 text-sm text-foreground">
          Status
          <select aria-label="Status" value={filters.status} className="bg-transparent pr-1 outline-none"
            onChange={(event) => onFilters({ ...filters, status: event.target.value })}>
            {statementStatuses.map((option) => <option key={option.value || "all"} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <ReportMetricCard label="Gerada no período" value={sellerMoney(generatedCents)} icon={<Wallet className="h-5 w-5" aria-hidden />} />
      <ReportMetricCard label="Recebida no período" value={sellerMoney(netReceivedCents)} accent icon={<CheckCircle2 className="h-5 w-5" aria-hidden />}>
        <p className="mt-2 text-xs text-slate-500">Valor líquido de estornos</p>
      </ReportMetricCard>
      <ReportMetricCard label="Saldo atual a receber" value={sellerMoney(currentPendingCents)} icon={<Clock3 className="h-5 w-5" aria-hidden />}>
        <p className="mt-2 text-xs text-slate-500">Posição em {reportCivilLabel(balanceAsOf)}</p>
      </ReportMetricCard>
    </div>
    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-800">Extrato de comissões</h2>
      {!statement.items.length ? (
        <div className="py-8 text-center text-sm text-slate-500">
          <p>{filtered ? "Nenhum lançamento neste recorte." : "Nenhum lançamento neste período."}</p>
          {filtered && <Button type="button" variant="outline" className="mt-3" onClick={onClear}>Limpar filtros</Button>}
        </div>
      ) : (
        <ul className="mt-3 divide-y">
          {statement.items.map((item) => (
            <li key={item.rowKey} className="grid gap-2 py-3 text-sm text-slate-600 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0 space-y-1 break-words">
                <p className="font-medium text-slate-900">{item.publicRef || item.reference} · {item.eventLabel || categoryLabel(item.category)}</p>
                <p>{kindLabels[item.kind]} · {reportCivilLabel(item.date)}{item.category ? ` · ${categoryLabel(item.category)}` : ""}</p>
                <p>Taxa {formatRate(item.rateBps / 10000)}</p>
              </div>
              <div className="space-y-1 sm:text-right">
                <p className={`font-semibold ${item.kind === "REVERSE" ? "text-red-700" : "text-slate-900"}`}>{sellerMoney(item.amountCents)}</p>
                <p className={item.status === "REVIEW" ? "font-medium text-amber-700" : undefined}>{statusLabels[item.status]}</p>
                {item.pendingAmountCents && <p>Saldo a receber {sellerMoney(item.pendingAmountCents)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {(hasPrevious || statement.nextCursor) && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" disabled={!hasPrevious} onClick={() => onPage()}>Anterior</Button>
          <Button variant="outline" size="sm" disabled={!statement.nextCursor} onClick={() => statement.nextCursor && onPage(statement.nextCursor)}>Próxima</Button>
        </div>
      )}
    </section>
  </div>;
}

export function SellerReportPanelSkeleton({ tab }: { tab: SellerReportTab }) {
  const bars = tab === "comissoes" ? 4 : 1;
  return <SellerLoading label="Buscando indicadores do relatório" className="space-y-4">
    <SellerKpiSkeletonGrid count={3} columns="xl:grid-cols-3" />
    <div className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
      <SellerLoadingBar className="h-5 w-40" />
      <SellerLoadingBar className="h-60 w-full rounded-xl" />
    </div>
    <div className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm">
      {Array.from({ length: bars }, (_, index) => <SellerLoadingBar key={index} className="h-12 w-full rounded-xl" />)}
    </div>
  </SellerLoading>;
}
