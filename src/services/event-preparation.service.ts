import { api } from "@/lib/axios";

export type PreparationContact = { id: string; name: string; type: string | null };

export type PreparationDateView = {
  dateEventId: string;
  startDate: string;
  endDate: string;
  type: string;
  contactIds: string[];
  contacts: PreparationContact[];
  version: number;
  confirmed: boolean;
};

export type PreparationServiceView = {
  serviceId: string;
  name: string;
  pending: boolean;
  confirmedDates: number;
  applicableDates: number;
  dates: PreparationDateView[];
};

export type PreparationView = {
  enabled: boolean;
  reason?: "not-event" | "no-operational-date";
  services: PreparationServiceView[];
};

export type PreparationConflictBody = {
  message?: string;
  current?: { dateEventId: string; contactIds: string[]; version: number }[];
};

export type ConfirmPreparationInput = {
  dateEventIds: string[];
  contactIds: string[];
  versions: Record<string, number>;
};

const path = (proposalId: string) => `/proposal/service-preparation/${encodeURIComponent(proposalId)}`;

export const eventPreparationService = {
  contacts: async (proposalId: string, signal: AbortSignal) => {
    const response = await api.get<{ data: PreparationContact[] }>(`${path(proposalId)}/contacts`, { signal });
    return response.data.data;
  },
  read: async (proposalId: string) => {
    const response = await api.get<{ data: PreparationView }>(path(proposalId));
    return response.data.data;
  },
  save: async (proposalId: string, serviceId: string, dateEventId: string, contactIds: string[], version: number) => {
    const response = await api.put<{ data: PreparationView }>(
      `${path(proposalId)}/${encodeURIComponent(serviceId)}/dates/${encodeURIComponent(dateEventId)}`,
      { contactIds, version },
    );
    return response.data.data;
  },
  confirm: async (proposalId: string, serviceId: string, body: ConfirmPreparationInput) => {
    const response = await api.post<{ data: PreparationView }>(
      `${path(proposalId)}/${encodeURIComponent(serviceId)}/confirm`,
      { ...body, saveSelection: true },
    );
    return response.data.data;
  },
};
