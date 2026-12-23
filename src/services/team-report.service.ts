import { api } from "@/lib/axios";
import type { ReportBlockResponse } from "@/types/venue";

export type TeamReportFilters = { venueId: string; year: number; month?: number; serviceId?: string };
type ReportService = { serviceId: string; name: string };
type Pagination = { page: number; pageSize: number; total: number };

export type TeamReportRow = {
  userId: string;
  userName: string;
  scheduledDays: number;
  assignments: number;
  serviceCounts: Record<string, number>;
};

export type TeamReportData = {
  availableServices: ReportService[];
  columns: ReportService[];
  period: { year: number; month: number | null };
  summary: { users: number; peopleDays: number; assignments: number; services: number };
  weekdays: number[];
  rows: TeamReportRow[];
  pagination: Pagination;
};

type TeamUserDates = {
  dates: { dateEventId: string; day: string; title: string; services: ReportService[] }[];
  pagination: Pagination;
};

export async function getTeamReport(filters: TeamReportFilters, page: number, signal: AbortSignal, pageSize = 20) {
  const response = await api.get<ReportBlockResponse<TeamReportData>>("/venue/reports/team", {
    params: { ...filters, page, pageSize }, signal,
  });
  return response.data.data;
}

export async function getTeamUserDates(filters: TeamReportFilters, userId: string, page: number, signal: AbortSignal) {
  const response = await api.get<ReportBlockResponse<TeamUserDates>>("/venue/reports/team/user-dates", {
    params: { ...filters, userId, page }, signal,
  });
  return response.data.data;
}
