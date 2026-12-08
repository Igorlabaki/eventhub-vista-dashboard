import { api } from "@/lib/axios";
import type { EventCategory, ProposalQuoteInput, RentalPricing, TrafficSource } from "@/types/proposal";
import type { ServiceArtwork, ServiceMenu } from "@/types/service";
import type { PublicServiceChoice } from "./proposal.service";

export type OptionAdjustment = {
  startDay: string;
  endDay: string;
  startHour: string;
  endHour: string;
  guestNumber: number;
  serviceIds?: string[];
  serviceHours?: { serviceId: string; hours: number }[];
};
export type ReviewedOptionAdjustment = { input: OptionAdjustment; key: string };
export type OptionAdjustmentQuote = { option: PublishedOption; key?: string; services: PublicServiceChoice[] };

export type ProposalOptionDraft = Omit<ProposalQuoteInput, "venueId" | "type" | "rentalCategoryId"> & {
  serviceMenus?: Record<string, ServiceMenu>;
  serviceGalleries?: Record<string, ServiceArtwork[]>;
  id: string;
  name: string;
  date?: string;
  startDay?: string;
  endDay?: string;
  discountPercent?: number;
  manualSubtotalCents?: number;
  manualReviewRequired?: boolean;
  invalidPrices?: string[];
};

export type OptionIssue = { optionId: string; field: string; message: string };

export type PublishedOption = {
  rentalPricing?: RentalPricing;
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  guestNumber: number;
  exemptGuestCount: number;
  halfGuestCount?: number;
  extraHourCourtesyQuantity: number;
  basePrice: number;
  extraHourPrice: number;
  extraHoursQty: number;
  minimumApplied: boolean;
  discountAmount: number;
  discountPercent?: number;
  totalAmount: number;
  services: Array<{
    serviceId?: string;
    name: string;
    pricingType: string;
    imageUrl?: string | null;
    menu?: ServiceMenu;
    gallery?: ServiceArtwork[];
    addOns?: import("@/types/service").ServiceAddOn[];
    manualAttendance?: boolean;
    halfQuantity?: number;
    description?: string | null;
    unitPrice: number;
    quantity: number;
    courtesyQuantity: number;
    amount: number;
  }>;
};

export type PublishedOptions = {
  revision: number;
  selectedOptionId: string | null;
  options: PublishedOption[];
};

export type OptionEditorState = {
  revision: number;
  publishedRevision: number;
  selectedOptionId: string | null;
  options: ProposalOptionDraft[];
  preview?: PublishedOption[];
  issues?: OptionIssue[];
  reviewKey?: string;
  hasUnpublishedChanges?: boolean;
};

export const proposalOptionsService = {
  async saveGeneralDetails(id: string, details: {
    rentalCategoryId?: string;
    completeClientName: string; completeCompanyName?: string; email: string | null; whatsapp: string;
    description: string; knowsVenue: boolean; eventCategory?: EventCategory; trafficSource: TrafficSource;
  }) {
    await api.patch(`/proposal/options/${encodeURIComponent(id)}/general-details`, details);
  },
  async editor(id: string) {
    return (await api.get<{ data: OptionEditorState }>(`/proposal/options/${encodeURIComponent(id)}`)).data.data;
  },
  async save(id: string, values: {
    revision: number; options: ProposalOptionDraft[]; publish: boolean; reopen: boolean;
    review: boolean; reviewKey?: string;
  }) {
    return (await api.put<{ data: OptionEditorState }>(`/proposal/options/${encodeURIComponent(id)}`, values)).data.data;
  },
  async published(reference: string) {
    return (await api.get<{ data: PublishedOptions | null }>(`/proposal/presentation/${encodeURIComponent(reference)}/options`)).data.data;
  },
  async quoteAdjustment(reference: string, values: { revision: number; optionId: string; adjustment?: OptionAdjustment }) {
    return (await api.post<{ data: OptionAdjustmentQuote }>(
      `/proposal/presentation/${encodeURIComponent(reference)}/options/quote`, values,
    )).data.data;
  },
  async choose(reference: string, values: { revision: number; optionId: string; reviewedAdjustment?: ReviewedOptionAdjustment }) {
    return (await api.post<{ data: { selectedOptionId: string } }>(
      `/proposal/presentation/${encodeURIComponent(reference)}/options/choose`, values,
    )).data.data;
  },
};
