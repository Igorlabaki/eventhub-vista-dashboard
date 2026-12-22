import { create } from "zustand";
import { eventPreparationService, type ConfirmPreparationInput, type PreparationConflictBody, type PreparationView } from "@/services/event-preparation.service";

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
  const response = (error as ApiError | undefined)?.response;
  if (response?.status === 409 && response.data?.current) throw new PreparationConflictError(response.data);
  throw error;
}

interface EventPreparationStore {
  byProposal: Record<string, PreparationView | undefined>;
  load: (proposalId: string) => Promise<PreparationView>;
  save: (proposalId: string, serviceId: string, dateEventId: string, contactIds: string[], version: number) => Promise<PreparationView>;
  confirm: (proposalId: string, serviceId: string, body: ConfirmPreparationInput) => Promise<PreparationView>;
}

export const useEventPreparationStore = create<EventPreparationStore>((set, get) => ({
  byProposal: {},
  load: async (proposalId) => {
    const previous = get().byProposal[proposalId];
    const view = await eventPreparationService.read(proposalId);
    const current = get().byProposal[proposalId];
    if (current && current !== previous) return current;
    set((state) => ({ byProposal: { ...state.byProposal, [proposalId]: view } }));
    return view;
  },
  save: async (proposalId, serviceId, dateEventId, contactIds, version) => {
    try {
      const view = await eventPreparationService.save(proposalId, serviceId, dateEventId, contactIds, version);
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
