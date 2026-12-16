import { api } from "@/lib/axios";
import { ProposalType } from "@/types/proposal";

export type RentalUnit = "PER_PERSON" | "PER_HOUR" | "PER_DAY" | "PER_PERSON_DAY" | "PER_PERSON_HOUR" | "TIERED";
export type RentalRule = {
  kind: "SURCHARGE" | "DISCOUNT" | "MINIMUM";
  title: string;
  amount: number;
  startDay: string | null;
  endDay: string | null;
  affectedDays: string | null;
};
export type RentalChoice = {
  id: string;
  name: string;
  proposalType: ProposalType;
  unit: RentalUnit;
  stay: boolean;
  weekdays: number[];
  usesCurrentPricing?: boolean;
};
export type RentalDraft = Omit<RentalChoice, "id" | "usesCurrentPricing"> & {
  rateCents: number;
  minimumCents: number | null;
  minimumMinutes: number | null;
};
export type RentalCategory = RentalChoice & RentalDraft & {
  archivedAt: string | null;
  rules: RentalRule[];
  version: number;
  publicEnabled: boolean;
};
type RentalCatalog = {
  publicEnabled: boolean;
  currentPricing: Pick<RentalDraft, "unit" | "stay" | "rateCents">;
  categories: RentalCategory[];
};
export const RENTAL_UNIT_LABELS: Record<RentalUnit, string> = {
  PER_PERSON: "por pessoa", PER_HOUR: "por hora", PER_DAY: "por diária",
  PER_PERSON_DAY: "por pessoa/dia", PER_PERSON_HOUR: "por pessoa/hora", TIERED: "por faixa",
};
export const rentalCatalogKey = (venueId: string) => ["rental-categories", venueId];
const endpoint = (venueId: string) => `/venue/${encodeURIComponent(venueId)}/rental-categories`;

export const rentalCategoriesService = {
  async list(venueId: string) {
    return (await api.get<{ data: RentalCatalog }>(endpoint(venueId))).data.data;
  },
  async choices(venueId: string, isPublic: boolean) {
    return (await api.get<{ data: RentalChoice[] }>(`${endpoint(venueId)}/${isPublic ? "public" : "choices"}`)).data.data;
  },
  async create(venueId: string, data: RentalDraft & { useCurrentPricing?: boolean; copyFromId?: string }) {
    return (await api.post<{ data: RentalCategory }>(endpoint(venueId), data)).data.data;
  },
  async update(venueId: string, id: string, data: Partial<RentalDraft> & { version: number; rules?: RentalRule[]; archive?: true; publicEnabled?: boolean }) {
    return (await api.patch<{ data: RentalCategory }>(`${endpoint(venueId)}/${id}`, data)).data.data;
  },
  async publicEnabled(venueId: string, enabled: boolean) {
    await api.put(`${endpoint(venueId)}/public`, { enabled });
  },
};
