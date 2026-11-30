import { isAxiosError } from "axios";
import { Tags } from "lucide-react";
import { ReportBlock } from "@/components/reports/ReportBlock";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useWeekdayPricing } from "@/hooks/venue/queries/weekdayPricing";
import type { WeekdayPricing, WeekdayPricingPeriod } from "@/types/venue";

const weekdays = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"];
const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const date = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });
const priceUnits: Record<WeekdayPricing["pricingModel"], string> = {
  PER_DAY: "por dia",
  PER_PERSON: "por pessoa",
  PER_PERSON_DAY: "por pessoa por dia",
  PER_PERSON_HOUR: "por pessoa por hora",
  TIERED: "por faixa de convidados",
};

function displayPeriod(period: WeekdayPricingPeriod) {
  const inclusiveEnd = Date.parse(period.endDateExclusive) - 86_400_000;
  return `${date.format(new Date(period.startDate))} a ${date.format(inclusiveEnd)}`;
}

function PriceRows({ data }: { data: WeekdayPricing }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Dia</TableHead>
          <TableHead scope="col">Eventos fechados</TableHead>
          <TableHead scope="col">Orçamentos registrados</TableHead>
          <TableHead scope="col">Conversão</TableHead>
          <TableHead scope="col">Ajuste</TableHead>
          <TableHead scope="col">Preço sugerido</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.days.map(day => (
          <TableRow key={day.isoWeekday}>
            <TableCell>
              <details>
                <summary className="cursor-pointer font-medium">{weekdays[day.isoWeekday - 1]}</summary>
                <p className="text-sm text-muted-foreground">
                  {day.historicalClosedEvents} eventos em {day.historicalDates} datas no histórico.
                  {day.historicalEventsPerDate !== null && (
                    <> {number.format(day.historicalEventsPerDate)} eventos por data de calendário.</>
                  )}
                </p>
              </details>
            </TableCell>
            <TableCell>{day.closedEvents}</TableCell>
            <TableCell>{day.recordedQuotes}</TableCell>
            <TableCell>
              {day.conversionRate === null ? (
                <><span aria-hidden="true">—</span><p className="text-xs text-slate-500">
                  Nenhum orçamento com {data.conversionMaturityDays} dias ou mais
                </p></>
              ) : (
                <>{percent.format(day.conversionRate)}<p className="text-xs text-slate-500">
                  {day.convertedMatureQuotes} de {day.matureQuotes} orçamentos com {data.conversionMaturityDays} dias ou mais
                </p></>
              )}
            </TableCell>
            <TableCell>
              {day.adjustmentPercent === null
                ? "Histórico insuficiente"
                : `${day.adjustmentPercent > 0 ? "+" : ""}${day.adjustmentPercent}%`}
            </TableCell>
            <TableCell>
              {day.suggestedPriceInCents !== null
                ? `${money.format(day.suggestedPriceInCents / 100)} ${priceUnits[data.pricingModel]}`
                : day.unavailableReason === "TIER_REQUIRED" ? "Preço por faixa de convidados"
                  : day.unavailableReason === "MISSING_BASE_PRICE" ? "Preço-base indisponível" : "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function VenueWeekdayPricing({ venueId, userId }: {
  venueId: string;
  userId: string;
}) {
  const { data, error, isPending, refetch } = useWeekdayPricing(venueId, userId);
  if (isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) return null;

  return (
    <ReportBlock
      icon={Tags}
      title="Sugestão de preço por dia da semana"
      subtitle={data?.selectedPeriod
        ? `Indicadores de ${displayPeriod(data.selectedPeriod)}`
        : "Indicadores de todo o histórico da casa"}
      className="min-w-0"
      isLoading={isPending}
      error={error}
      onRetry={() => void refetch()}
      isEmpty={false}
    >
      {data && (
        <div className="space-y-3">
          <div className="space-y-1 text-sm text-slate-500">
            <p>Histórico da sugestão: {data.recommendationPeriod ? displayPeriod(data.recommendationPeriod) : "sem período disponível"}</p>
            <p>A conversão considera orçamentos criados há {data.conversionMaturityDays} dias ou mais.</p>
            {data.basePriceInCents !== null && (
              <p>Preço-base atual: {money.format(data.basePriceInCents / 100)} {priceUnits[data.pricingModel]}</p>
            )}
            {data.days.every(day => day.closedEvents === 0 && day.recordedQuotes === 0) && (
              <p>Sem eventos fechados ou orçamentos registrados no período.</p>
            )}
          </div>
          <PriceRows data={data} />
        </div>
      )}
    </ReportBlock>
  );
}
