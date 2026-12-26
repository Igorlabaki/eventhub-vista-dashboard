import { Attachment } from "./attachment";
import { DateEvent } from "./date-event";
import { Organization } from "./organization";
import { OwnerVenue } from "./owner";
import type { Image } from "@/types/image";

export interface Venue {
  id: string;
  name: string;
  description?: string;
  slogan?: string | null;
  email?: string | null;
  url?: string | null;
  links?: { kind: string; label: string; href: string }[];
  tiktokUrl?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  tourVideoUrl?: string | null;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  proposalPrimaryColor?: string | null;
  proposalSecondaryColor?: string | null;
  proposalTextColor?: string | null;
  street: string;
  streetNumber: string;
  minimumNights?: number | null;
  complement?: string | null;
  neighborhood: string;
  city: string;
  state: string;
  standardEventDuration?: number | null;
  checkIn?: string | null;
  checkOut?: string | null;
  cep: string;
  hasOvernightStay: boolean;
  createdAt: Date;
  organizationId: string;
  pricingModel: string; // Se for enum, troque para o tipo do enum
  pricePerPerson?: number | null;
  pricePerDay?: number | null;
  pricePerPersonDay?: number | null;
  pricePerPersonHour?: number | null;
  maxGuest: number;
  whatsappNumber?: string | null;
  minimumPrice?: number | null;
  openingHour?: string,
  closingHour?: string,
  showOnOrganization: boolean;
  images: Image[]
  // Relacionamentos (ajuste os tipos conforme seus models)
  organization: Organization;
  dateEvent: DateEvent[];
  /*texts: any[];
  contacts: any[];
  ;
  expenses: any[];
  services: any[];
  Payment: any[];
  questions: any[];
  proposals: any[];
  
 ;
  notifications: any[];
  UserPermission: any[];
  seasonalFee: any[];
  contracts: any[];
  goals: any[]; 
  */
  ownerVenue: OwnerVenue[]
  attachments: Attachment[];
};

export interface CreateVenueDTO {
  userId: string;
  organizationId: string;

  cep: string;
  description?: string;
  whatsappNumber?: string;
  minimumPrice?: string;
  email: string;
  name: string;
  url?: string;
  city: string;
  state: string;
  street: string;
  minimumNights?: string;
  tiktokUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  logoUrl?: string;
  logoFile?: File;
  faviconFile?: File;
  checkIn?: string;
  maxGuest: string;
  checkOut?: string;
  streetNumber: string;
  standardEventDuration?: string;
  neighborhood: string;
  owners: string[];
  hasOvernightStay: boolean;
  complement?: string;
  openingHour?: string;
  closingHour?: string;
  pricePerDay?: string;
  pricePerPerson?: string;
  pricePerPersonDay?: string;
  pricePerPersonHour?: string;
  pricingModel: "PER_PERSON" | "PER_DAY" | "PER_PERSON_DAY" | "PER_PERSON_HOUR";

}

export interface UpdateVenueDTO {
  userId: string;
  venueId: string;
  description?: string;
  slogan?: string;
  whatsappNumber?: string;
  minimumPrice?: string;
  cep?: string;
  email?: string;
  name?: string;
  url?: string;
  minimumNights?: string;
  city?: string;
  state?: string;
  street?: string;
  checkIn?: string;
  tiktokUrl?: string;
  instagramUrl?: string;
  openingHour?: string;
  closingHour?: string;
  facebookUrl?: string;
  tourVideoUrl?: string;
  logoUrl?: string;
  proposalPrimaryColor?: string;
  proposalSecondaryColor?: string;
  proposalTextColor?: string;
  standardEventDuration?: string;
  logoFile?: File;
  faviconFile?: File;
  maxGuest?: string;
  checkOut?: string;
  streetNumber?: string;
  neighborhood?: string;
  owners?: string[];
  hasOvernightStay?: boolean;
  complement?: string;
  pricePerDay?: string;
  pricePerPerson?: string;
  pricePerPersonDay?: string;
  pricePerPersonHour?: string;
  pricingModel: "PER_PERSON" | "PER_DAY" | "PER_PERSON_DAY" | "PER_PERSON_HOUR";
  isShowOnOrganization?: boolean;
}

export interface UpdateVenueInfoDTO {
  userId: string;
  venueId: string;
  name: string;
  tiktokUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  url?: string;
  description?: string;
  state: string;
  city: string;
  isShowOnOrganization: boolean;
}

export type ItemListVenueResponse = {
  id: string;
  name: string;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  slogan?: string | null;
  proposalPrimaryColor?: string | null;
  proposalSecondaryColor?: string | null;
  proposalTextColor?: string | null;
  images: Image[];
  DateEvent: DateEvent[];
  _count: {
    DateEvent: number;
  };
  city: string;
  state: string;
  description: string;
  tiktokUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  url?: string;
  links?: { kind: string; label: string; href: string }[];
  texts: Text[];
  isShowOnOrganization: boolean;
};

export interface VenueDashboardData {
  revenueBasis?: "approvedStartDate";
  totalEventsInYear: number;
  eventsThisMonth: number;
  proposalsInMonth: number;
  proposalsVariation: {
    value: number;
    isPositive: boolean;
  };
  totalVisits: number;
  visitsVariation: {
    value: number;
    isPositive: boolean;
  };
  monthlyRevenue: number;
  revenueVariation: {
    value: number;
    isPositive: boolean;
  };
  yearlyChange?: {
    events: number | null;
    proposals: number | null;
    visits: number | null;
    revenue: number | null;
  };
  monthlyRevenueList: {
    month: number;
    revenue: number;
  }[] | null;
  nextEvent: {
    id: string;
    title: string;
    startDate: Date;
    endDate: Date;
    type: string;
    proposalId: string | null;
  } | null;
  nextVisit: {
    id: string;
    title: string;
    startDate: Date;
    endDate: Date;
    type: string;
    proposalId: string | null;
  } | null;
  proposalYears: number[];
  sameMonthRevenueByYear: {
    year: number;
    revenue: number;
  }[] | null;
}


export interface VenueByIdResponse {
  success: true,
  message: string,
  data: Venue,
  count: number,
  type: string
}
export interface VenueDashboardByIdResponse {
  success: true,
  message: string,
  data: VenueDashboardData,
  count: number,
  type: string
}

export interface VenueListResponse {
  success: true,
  message: string,
  data: {
    venueList: ItemListVenueResponse[]
  },
  count: number,
  type: string
}

export interface VenueCreateResponse {
  success: true,
  message: string,
  data: Venue,
  count: number,
  type: string
}

export interface VenueDeleteResponse {
  success: true,
  message: string,
  data: Venue,
  count: number,
  type: string
}

export interface VenueUpdateResponse {
  success: true,
  message: string,
  data: Venue,
  count: number,
  type: string
}

export interface VenueAnalyticsResponse {
  success: boolean;
  message: string;
  data: {
    totalEvents: number;
    totalRevenue: number;
    averageGuests: number;
    monthlyStats: Array<{
      month: string;
      events: number;
      revenue: number;
      guests: number;
    }>;
  };
  count: number;
  type: string;
}

export interface TrafficSource {
  name: string;
  count: number;
}

export interface EventCategoryCount {
  key: string | null;
  count: number;
  amount?: number;
}

export interface TrafficData {
  all: number;
  sortedSources: TrafficSource[];
  categories?: EventCategoryCount[];
}

export interface MonthData {
  month: string;
  count: number;
  total: number;
  guestNumber: number;
}

export interface AnalysisData {
  total: {
    count: number;
    total: number;
    guestNumber: number;
  };
  approved: {
    count: number;
    total: number;
    guestNumber: number;
  };
  analysisEventsByMonth: MonthData[];
  analysisProposalByMonth: MonthData[];
  averageYears?: number[];
  averageByMonth?: AverageMonthData[];
}

/** Media do mes nos anos com receita do espaco; `rate` em porcentagem. */
export interface AverageMonthData {
  month: string;
  proposals: number;
  approved: number;
  rate: number;
}

export interface GetVenueAnalysisByMonthParams {
  venueId: string;
  year: string;
  approved?: boolean;
  average?: boolean;
}

export interface GetVenueTrafficCountParams {
  venueId: string;
  year: string;
  approved?: boolean;
  month?: number;
}

export interface VenueAnalysisByMonthResponse {
  success: boolean;
  message: string;
  data: AnalysisData;
  count: number;
  type: string;
}

export interface VenueTrafficCountResponse {
  success: boolean;
  message: string;
  data: TrafficData;
  count: number;
  type: string;
}

export type ReportEventCategory = "CORPORATE" | "BIRTHDAY" | "BACHELOR_PARTY" | "WEDDING" | "COFFEE_BREAK" | "OTHER";
/** `NONE` = sem categoria; ausente = todas. */
export type ReportEventCategoryFilter = ReportEventCategory | "NONE";

export interface ReportBlockParams {
  venueId: string;
  year: number;
  month?: number;
  eventCategory?: ReportEventCategoryFilter;
}

export type OccupancyGroup = "events" | "visits" | "blocks";
export type OccupancyKey = OccupancyGroup | "total";

export interface OccupancyCell {
  weekday: number;
  band: number;
  events: number;
  visits: number;
  blocks: number;
  total: number;
}

/** Minutos; `weekday` 0 = domingo; `band` 0 = 00–02. */
export interface OccupancyData {
  period: { kind: "year" | "month"; year: number; month: number | null };
  bandHours: number;
  cells: OccupancyCell[];
  totals: Record<OccupancyKey, number>;
  daysWithRecords: Record<OccupancyKey, number>;
  occupancyRate: null;
  availability: { defined: false; openingHour: string | null; closingHour: string | null };
  discarded: number;
}

export type LeadTimeBucketKey = "0-7" | "8-30" | "31-90" | "90+";

export interface LeadTimeData {
  year: number;
  eventCategory: ReportEventCategoryFilter | null;
  created: number;
  considered: number;
  excluded: number;
  approved: number;
  medianDays: number | null;
  buckets: {
    key: LeadTimeBucketKey;
    minDays: number;
    maxDays: number | null;
    total: number;
    approved: number;
    approvalRate: number | null;
  }[];
}

export interface ServiceAdherenceItem {
  serviceId: string;
  name: string;
  proposals: number;
  adherence: number;
  amountSum: number | null;
  linesWithAmount: number;
  linesTotal: number;
}

export interface ServiceAdherenceData {
  year: number;
  eventCategory: ReportEventCategoryFilter | null;
  approvedProposals: number;
  services: ServiceAdherenceItem[];
}

export type GuestBucketKey = "0-50" | "51-100" | "101-150" | "151+" | "unknown";

export interface EventOriginPlace {
  label: string;
  count: number;
}

export interface EventOriginData {
  year: number;
  events: number;
  cities: EventOriginPlace[];
  states: EventOriginPlace[];
  neighborhoods: EventOriginPlace[];
}

export interface VisitStudyRate {
  total: number;
  approved: number;
  rate: number | null;
}

export interface VisitStudyData {
  year: number;
  visits: { held: number; upcoming: number; unlinked: number };
  conversion: { considered: number; approved: number; rate: number | null; closedBeforeVisit: number };
  comparison: { withVisit: VisitStudyRate; withoutVisit: VisitStudyRate };
  medianDays: number | null;
}

export interface EventProfileData {
  year: number;
  events: number;
  guestBuckets: { key: GuestBucketKey; min: number | null; max: number | null; count: number }[];
  categories: { eventCategory: ReportEventCategory | null; count: number }[];
  capacity: {
    maxGuest: number;
    atLeast80: number;
    above100: number;
    atLeast80Rate: number | null;
    above100Rate: number | null;
  } | null;
}

export type AdsChannel = "INSTAGRAM" | "FACEBOOK" | "TIKTOK" | "GOOGLE" | "OTHER";

export interface AdsReportTotals {
  spent: number;
  proposals: number;
  events: number;
  revenue: number;
  costPerProposal: number | null;
  costPerEvent: number | null;
  roas: number | null;
}

export interface AdsReportRow extends AdsReportTotals {
  /** `null` = gasto de Publicidade sem canal. */
  channel: AdsChannel | null;
}

export interface AdsReportData {
  year: number;
  rows: AdsReportRow[];
  total: AdsReportTotals;
}

export type CommercialDimension =
  | "category"
  | "channel"
  | "weekday"
  | "guests"
  | "price"
  | "leadTime"
  | "discount"
  | "duration"
  | "services";

export interface CommercialSummary {
  proposals: number;
  closed: number;
  conversion: number | null;
  quoteTicket: number | null;
  closedTicket: number | null;
  contractedRevenue: number;
}

export interface CommercialSegment {
  key: string;
  label: string;
  proposals: number;
  proposalShare: number | null;
  closed: number;
  conversion: number | null;
  quoteTicket: number | null;
  closedTicket: number | null;
  contractedRevenue: number;
  revenueShare: number | null;
  discountAmount?: number;
  adhesion?: number | null;
  serviceRevenue?: number | null;
  required?: boolean;
  avgHours?: number | null;
  revenuePerHour?: number | null;
  rentalPerHour?: number | null;
}

export interface CommercialAnalysisData {
  year: number;
  month: number | null;
  population: "startDate";
  leadTimePopulation: "createdAt";
  summary: CommercialSummary & { previous: CommercialSummary | null };
  capacity: { maxGuest: number } | null;
  leadTimeExcluded: number;
  discountNote: string;
  dimensions: Record<CommercialDimension, CommercialSegment[]>;
}

export type SimulatorPeriodKind = "year" | "month" | "last12" | "custom";
export type SimulatorWarning = "INCOMPLETE_PERIOD" | "NO_HISTORY" | "NO_EXPENSES" | "PRICES_OMITTED";

export interface SimulatorBaselineData {
  period: {
    kind: SimulatorPeriodKind;
    label: string;
    gte: string;
    lt: string;
    months: number;
    incomplete: boolean;
  };
  history: {
    proposals: number;
    closed: number;
    conversion: number | null;
    closedTicket: number | null;
    quoteTicket: number | null;
    contractedRevenue: number;
    rentalTicket: number | null;
    monthlyProposals: number[];
    monthlyClosed: number[];
    monthlyRevenue: number[];
  };
  expenses: { total: number; recurring: number; sporadic: number };
  capacity: { maxGuest: number } | null;
  eventCapacity: null;
  prices: {
    pricingModel: string;
    minimumPrice: number | null;
    pricePerPerson: number | null;
    pricePerDay: number | null;
    pricePerPersonDay: number | null;
    pricePerPersonHour: number | null;
    rentalCategories: { name: string; rateCents: number; unit: string }[];
    weekday: { name: string; weekdays: string; rateCents: number; unit: string }[] | null;
  } | null;
  warnings: SimulatorWarning[];
}

export interface ReportBlockResponse<T> {
  success: boolean;
  message: string;
  data: T;
  count: number;
  type: string;
}
export type WeekdayPricingPeriod = { startDate: string; endDateExclusive: string };

export type WeekdayPricing = {
  selectedPeriod: WeekdayPricingPeriod | null;
  recommendationPeriod: WeekdayPricingPeriod | null;
  denominatorBasis: "CALENDAR_DATES";
  conversionMaturityDays: number;
  minimumHistoricalEvents: number;
  minimumHistoricalDatesPerWeekday: number;
  historicalClosedEvents: number;
  pricingModel: "PER_DAY" | "PER_PERSON" | "PER_PERSON_DAY" | "PER_PERSON_HOUR" | "TIERED";
  basePriceInCents: number | null;
  currency: "BRL";
  days: Array<{
    isoWeekday: number;
    closedEvents: number;
    recordedQuotes: number;
    matureQuotes: number;
    convertedMatureQuotes: number;
    conversionRate: number | null;
    historicalClosedEvents: number;
    historicalDates: number;
    historicalEventsPerDate: number | null;
    historicalIndex: number | null;
    adjustmentPercent: -15 | -8 | 0 | 8 | 15 | null;
    suggestedPriceInCents: number | null;
    unavailableReason: "INSUFFICIENT_HISTORY" | "MISSING_BASE_PRICE" | "TIER_REQUIRED" | null;
  }>;
};
