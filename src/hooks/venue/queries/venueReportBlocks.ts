import { venueService } from '@/services/venue.service';
import { ReportEventCategoryFilter, SimulatorPeriodKind } from '@/types/venue';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

const STALE_TIME = 5 * 60 * 1000;

const blockQuery = { placeholderData: keepPreviousData, staleTime: STALE_TIME, retry: 1 } as const;

export const useReportOccupancy = (venueId: string | undefined, year: number, month?: number) =>
  useQuery({
    queryKey: ['venueReportBlock', 'occupancy', venueId, year, month ?? null],
    queryFn: () => venueService.getReportOccupancy({ venueId: venueId!, year, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportLeadTime = (
  venueId: string | undefined,
  year: number,
  eventCategory?: ReportEventCategoryFilter,
  month?: number,
) =>
  useQuery({
    queryKey: ['venueReportBlock', 'lead-time', venueId, year, month ?? null, eventCategory ?? null],
    queryFn: () => venueService.getReportLeadTime({ venueId: venueId!, year, eventCategory, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportServiceAdherence = (
  venueId: string | undefined,
  year: number,
  eventCategory?: ReportEventCategoryFilter,
  month?: number,
) =>
  useQuery({
    queryKey: ['venueReportBlock', 'service-adherence', venueId, year, month ?? null, eventCategory ?? null],
    queryFn: () => venueService.getReportServiceAdherence({ venueId: venueId!, year, eventCategory, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportAds = (venueId: string | undefined, year: number, month?: number) =>
  useQuery({
    queryKey: ['venueReportBlock', 'ads', venueId, year, month ?? null],
    queryFn: () => venueService.getReportAds({ venueId: venueId!, year, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportEventProfile = (venueId: string | undefined, year: number, month?: number) =>
  useQuery({
    queryKey: ['venueReportBlock', 'event-profile', venueId, year, month ?? null],
    queryFn: () => venueService.getReportEventProfile({ venueId: venueId!, year, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportEventOrigin = (venueId: string | undefined, year: number, month?: number) =>
  useQuery({
    queryKey: ['venueReportBlock', 'event-origin', venueId, year, month ?? null],
    queryFn: () => venueService.getReportEventOrigin({ venueId: venueId!, year, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportVisitStudy = (venueId: string | undefined, year: number, month?: number) =>
  useQuery({
    queryKey: ['venueReportBlock', 'visit-study', venueId, year, month ?? null],
    queryFn: () => venueService.getReportVisitStudy({ venueId: venueId!, year, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportCommercialAnalysis = (venueId: string | undefined, year: number, month?: number) =>
  useQuery({
    queryKey: ['venueReportBlock', 'commercial-analysis', venueId, year, month ?? null],
    queryFn: () => venueService.getReportCommercialAnalysis({ venueId: venueId!, year, month }),
    select: (response) => response.data,
    enabled: !!venueId,
    ...blockQuery,
  });

export const useReportSimulatorBaseline = (
  venueId: string | undefined,
  params: { period: SimulatorPeriodKind; year?: number; month?: number; from?: string; to?: string },
) =>
  useQuery({
    queryKey: ['venueReportBlock', 'simulator-baseline', venueId, params.period, params.year ?? null, params.month ?? null, params.from ?? null, params.to ?? null],
    queryFn: () => venueService.getReportSimulatorBaseline({ venueId: venueId!, ...params }),
    select: (response) => response.data,
    enabled: !!venueId && (params.period !== 'custom' || (!!params.from && !!params.to)),
    ...blockQuery,
  });
