import { beforeEach, describe, expect, it, vi } from "vitest";

const listProposals = vi.fn();
const updateProposalPerPerson = vi.fn();
const getProposalById = vi.fn();

vi.mock("@/services/proposal.service", () => ({
  proposalService: {
    listProposals: (...args: unknown[]) => listProposals(...args),
    updateProposalPerPerson: (...args: unknown[]) => updateProposalPerPerson(...args),
    getProposalById: (...args: unknown[]) => getProposalById(...args),
  },
}));

import { useProposalStore } from "./proposalStore";

const summary = { total: 2, monthAmount: 9089, amountMax: 9000, conversionRate: 100, daily: [] };

describe("fetchEvents", () => {
  beforeEach(() => {
    listProposals.mockReset();
    useProposalStore.setState({ events: [], eventListPagination: null, eventListSummary: null, eventListError: null });
  });

  it("forca approved e guarda o resumo", async () => {
    listProposals.mockResolvedValue({
      data: { proposalList: [{ id: "p1" }], summary },
      pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    });

    await useProposalStore.getState().fetchEvents({ venueId: "v1", summary: true, day: "28", minAmount: 4000, approved: false });

    expect(listProposals).toHaveBeenCalledWith(expect.objectContaining({ venueId: "v1", summary: true, day: "28", minAmount: 4000, approved: true }));
    expect(useProposalStore.getState().eventListSummary).toEqual(summary);
    expect(useProposalStore.getState().events).toHaveLength(1);
  });

  it("limpa o resumo no erro", async () => {
    useProposalStore.setState({ eventListSummary: summary });
    listProposals.mockRejectedValue({ response: { data: { message: "falhou" } } });

    await useProposalStore.getState().fetchEvents({ venueId: "v1", summary: true });

    expect(useProposalStore.getState().eventListSummary).toBeNull();
    expect(useProposalStore.getState().eventListError).toBe("falhou");
    expect(useProposalStore.getState().isLoadingEvents).toBe(false);
  });
});

describe("updateProposalPerPerson", () => {
  beforeEach(() => {
    updateProposalPerPerson.mockReset();
    getProposalById.mockReset();
    useProposalStore.setState({ currentProposal: null, proposals: [], isLoading: false, error: null });
  });

  it("substitui o orçamento salvo pela versão completa, com os serviços", async () => {
    const full = { id: "p1", completeClientName: "Ana", proposalServices: [{ id: "line" }] };
    useProposalStore.setState({ currentProposal: { id: "p1", proposalServices: [{ id: "old" }] } as never });
    updateProposalPerPerson.mockResolvedValue({ data: { id: "p1", completeClientName: "Ana" } });
    getProposalById.mockResolvedValue({ data: full });

    await useProposalStore.getState().updateProposalPerPerson({} as never);

    expect(getProposalById).toHaveBeenCalledWith("p1");
    expect(useProposalStore.getState().currentProposal).toEqual(full);
    expect(useProposalStore.getState().isLoading).toBe(false);
  });

  it("mantém os serviços já carregados se o recarregamento falhar", async () => {
    useProposalStore.setState({
      currentProposal: { id: "p1", completeClientName: "Antes", proposalServices: [{ id: "old" }] } as never,
    });
    updateProposalPerPerson.mockResolvedValue({ data: { id: "p1", completeClientName: "Depois" } });
    getProposalById.mockRejectedValue(new Error("offline"));

    await useProposalStore.getState().updateProposalPerPerson({} as never);

    expect(useProposalStore.getState().currentProposal).toMatchObject({
      id: "p1",
      completeClientName: "Depois",
      proposalServices: [{ id: "old" }],
    });
  });
});
