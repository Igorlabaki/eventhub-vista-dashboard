import { create } from "zustand";
import { eventPreparationService, type PreparationConflictBody, type PreparationView } from "@/services/event-preparation.service";

export class PreparationConflictError extends Error {
  current: NonNullable<PreparationConflictBody["current"]>;

  constructor(body: PreparationConflictBody) {
    super(body.message || "A equipe desta data já mudou.");
    this.current = body.current ?? [];
  }
}

interface ApiError {
  response?: { status?: number; data?: PreparationConflictBody & { message?: string } };
}

function raise(error: unknown): never {
  const response = (error as ApiError).response;
  if (response?.status === 409 && response.data?.current) throw new PreparationConflictError(response.data);
  const message = response?.data?.message || "Não foi possível gravar a preparação.";
  throw new Error(message);
}

interface EventPreparationStore {
  byProposal: Record<string, PreparationView | undefined>;
  load: (proposalId: string) => Promise<PreparationView>;
  save: (proposalId: string, serviceId: string, dateEventId: string, contactIds: string[]) => Promise<PreparationView>;
  confirm: (proposalId: string, serviceId: string, body: { dateEventIds: string[]; contactIds: string[]; versions: Record<string, number> }) => Promise<PreparationView>;
}

export const useEventPreparationStore = create<EventPreparationStore>((set) => ({
  byProposal: {},
  load: async (proposalId) => {
    const view = await eventPreparationService.read(proposalId);
    set((state) => ({ byProposal: { ...state.byProposal, [proposalId]: view } }));
    return view;
  },
  save: async (proposalId, serviceId, dateEventId, contactIds) => {
    try {
      const view = await eventPreparationService.save(proposalId, serviceId, dateEventId, contactIds);
      set((state) => ({ byProposal: { ...state.byProposal, [proposalId]: view } }));
      return view;
    } catch (error) {
      raise(error);
    }
  },
  confirm: async (proposalId, serviceId, body) => {
    try {
      const view = await eventPreparationService.confirm(proposalId, serviceId, body);
      set((state) => ({ byProposal: { ...state.byProposal, [proposalId]: view } }));
      return view;
    } catch (error) {
      raise(error);
    }
  },
}));
