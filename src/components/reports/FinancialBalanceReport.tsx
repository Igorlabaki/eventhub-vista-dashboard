import { useEffect, useState } from "react";
import { expenseService } from "@/services/expenseService";
import { ExpenseAnalysis } from "@/types/expense";
import { VenueReportsSkeleton } from "./VenueReportsSkeleton";
import { useAnalysisYear } from "./useAnalysisYear";
import { alignMonths } from "./report-metrics";
import { FinancialReportCard } from "./FinancialReportCard";
import { FinanceInput } from "./finance-metrics";
import { AdsInvestmentCard } from "./AdsInvestmentCard";

function useExpenseYear(venueId: string, year: string, month: number | null) {
  const key = JSON.stringify([venueId, year, month]);
  const [result, setResult] = useState<{ key: string; data: ExpenseAnalysis | "error" }>();

  useEffect(() => {
    if (!venueId || !year) return;
    let active = true;
    expenseService.analysis({ venueId, year, ...(month ? { month } : {}) })
      .then((response) => {
        if (active) setResult({ key, data: response.data ?? "error" });
      })
      .catch(() => {
        if (active) setResult({ key, data: "error" });
      });
    return () => {
      active = false;
    };
  }, [venueId, year, month, key]);

  return result?.key === key ? result.data : null;
}

export function FinancialBalanceReport({
  selectedYear,
  selectedMonth,
  venueId,
}: {
  selectedYear: string;
  selectedMonth: number | null;
  venueId: string;
}) {
  const previousYear = String(Number(selectedYear) - 1);
  const currentEvents = useAnalysisYear(venueId, selectedYear, true);
  const previousEvents = useAnalysisYear(venueId, previousYear, true);
  const currentExpenses = useExpenseYear(venueId, selectedYear, selectedMonth);
  const previousExpenses = useExpenseYear(venueId, previousYear, selectedMonth);

  if (currentExpenses === "error" || previousExpenses === "error") {
    return <p role="alert">Não foi possível carregar as despesas. Recarregue o relatório para tentar novamente.</p>;
  }

  if (!currentEvents || !currentExpenses) {
    return <VenueReportsSkeleton />;
  }

  const revenueMonths = alignMonths(currentEvents.analysisEventsByMonth, "total");
  const previousRevenueMonths = previousEvents ? alignMonths(previousEvents.analysisEventsByMonth, "total") : null;
  const monthIndex = selectedMonth ? selectedMonth - 1 : -1;
  const expenseTotal = (expenses: ExpenseAnalysis) => selectedMonth
    ? (expenses.total.monthly || 0) + (expenses.total.esporadic || 0)
    : (expenses.total.annual || 0) + (expenses.total.esporadic || 0);
  const input: FinanceInput = {
    year: selectedYear,
    previousYear,
    month: selectedMonth,
    revenue: currentEvents.approved?.total || 0,
    revenueMonths,
    recurringMonthly: currentExpenses.total.monthly || 0,
    recurringAnnual: currentExpenses.total.annual || 0,
    sporadicTotal: currentExpenses.total.esporadic || 0,
    composition: [
      ...currentExpenses.recurring
        .filter((item) => (selectedMonth ? item.monthly : item.annual) > 0)
        .map((item) => ({ name: item.name, value: selectedMonth ? item.monthly : item.annual })),
      ...currentExpenses.esporadic
        .filter((item) => item.total > 0)
        .map((item) => ({ name: item.name, value: item.total })),
    ],
    previous: previousEvents && previousExpenses
      ? {
          revenue: monthIndex < 0 ? (previousEvents.approved?.total || 0) : (previousRevenueMonths?.[monthIndex] || 0),
          expenses: expenseTotal(previousExpenses),
        }
      : null,
  };

  return (
    <div className="space-y-4">
      <FinancialReportCard input={input} />
      <AdsInvestmentCard venueId={venueId} year={Number(selectedYear)} month={selectedMonth} />
    </div>
  );
}
