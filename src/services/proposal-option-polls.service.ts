import { api } from "@/lib/axios";

export type PollOption = {
  id: string; name: string; startDate: string; endDate: string; guestNumber: number;
  extraHourCourtesyQuantity: number; totalAmount?: number;
  services: { name: string; courtesyQuantity: number }[];
};
export type OptionPoll = {
  id: string; question: string; showPrices: boolean; deadline: string | null; closed: boolean; options: PollOption[];
};
export type ManagedOptionPoll = OptionPoll & { counts: Record<string, number>; canReopen: boolean };
export type GuestOptionPoll = OptionPoll & {
  selectedOptionId: string | null;
  confirmedOptionName?: string;
  result?: { highestCount: number; leadingOptionIds: string[] };
  venue: { name: string; logoUrl?: string | null; proposalPrimaryColor?: string | null;
    proposalSecondaryColor?: string | null; proposalTextColor?: string | null };
};
type PollAction = { action: "status" } | { action: "close" | "reopen"; pollId: string } |
  { action: "create"; optionIds: string[]; question: string; showPrices: boolean; deadline?: string };

export const optionPollService = {
  async manage(reference: string, revision: number, action: PollAction) {
    return (await api.post<{ data: ManagedOptionPoll | null }>(
      `/proposal/presentation/${encodeURIComponent(reference)}/options/poll`, { ...action, revision },
    )).data.data;
  },
  async read(id: string, voter: string) {
    return (await api.post<{ data: GuestOptionPoll }>(`/proposal/option-polls/${encodeURIComponent(id)}/read`, { voter })).data.data;
  },
  async vote(id: string, voter: string, optionId: string) {
    return (await api.post<{ data: { selectedOptionId: string } }>(
      `/proposal/option-polls/${encodeURIComponent(id)}/vote`, { voter, optionId },
    )).data.data;
  },
};
