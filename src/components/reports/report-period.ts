export type ReportPeriod = {
  year: string;
  month: number | null;
};

export function initialReportPeriod(now = new Date()): ReportPeriod {
  return { year: String(now.getFullYear()), month: null };
}

/** Trocar o ano conserva o mes marcado. Anual continua Anual. */
export function withReportYear(period: ReportPeriod, year: string): ReportPeriod {
  return { year, month: period.month };
}
