import { api } from "@/lib/axios";
import type { ProposalQuoteInput, UpdateProposalPerPersonDTO } from "@/types/proposal";
import type { ServiceArtwork, ServiceMenu, ServiceAddOn } from "@/types/service";

export type ServiceRevisionInput = Pick<UpdateProposalPerPersonDTO["data"], "serviceMenus" | "serviceGalleries" | "serviceAddOns"> &
  Pick<ProposalQuoteInput, "serviceAttendance">;

type RevisionService = {
  serviceId: string;
  serviceName: string;
  pricingType: string;
  amount: number;
  quantity: number;
  halfQuantity?: number;
  courtesyQuantity?: number;
  menu?: ServiceMenu;
  gallery?: ServiceArtwork[];
  addOns?: ServiceAddOn[];
};

export type ServiceRevision = {
  venueId: string;
  previous: { totalAmount: number; serviceLines: RevisionService[] };
  next: { totalAmount: number; serviceLines: RevisionService[] };
  acceptedAt: string | null;
  active: boolean;
};

const reviewPath = (key: string, revision: string) =>
  `/proposal/presentation/${encodeURIComponent(key)}/service-revisions/${encodeURIComponent(revision)}`;

export const proposalServiceRevisionService = {
  publish: async (proposalId: string, input: ServiceRevisionInput, expectedUpdatedAt: string) => {
    const response = await api.post<{ data: { id: string; updatedAt: string } }>(
      `/proposal/service-revisions/${encodeURIComponent(proposalId)}`, { ...input, expectedUpdatedAt });
    return response.data.data;
  },
  read: async (key: string, revision: string) => {
    const response = await api.get<{ data: ServiceRevision }>(reviewPath(key, revision));
    return response.data.data;
  },
  accept: async (key: string, revision: string) => { await api.post(`${reviewPath(key, revision)}/accept`); },
};
