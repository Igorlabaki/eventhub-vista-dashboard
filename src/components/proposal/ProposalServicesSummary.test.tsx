import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { DateEventType } from "@/types/dateEvent";
import { ProposalType } from "@/types/proposal";
import { ProposalServicesSummary } from "./ProposalServicesSummary";

const proposal = {
  id: "proposal",
  venueId: "venue",
  startDate: "2027-01-16T12:00:00.000Z",
  endDate: "2027-01-16T19:00:00.000Z",
  approved: false,
  type: ProposalType.EVENT,
};

const { useProposalStore } = vi.hoisted(() => ({ useProposalStore: vi.fn() }));
vi.mock("@/store/proposalStore", () => ({ useProposalStore }));

vi.mock("@/store/venueStore", () => ({ useVenueStore: () => ({ selectedVenue: null }) }));

const booking = {
  venueId: "venue",
  startDate: "2027-01-16T18:00:00.000Z",
  endDate: "2027-01-16T21:00:00.000Z",
  type: DateEventType.EVENT,
  proposalId: "other-proposal",
};

function renderSummary(events?: (typeof booking)[], canEditOptions = false, details = proposal) {
  useProposalStore.mockReturnValue({ currentProposal: details });
  const client = new QueryClient();
  if (events) client.setQueryData(["venue-date-events", "venue"], events);
  return renderToStaticMarkup(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ProposalServicesSummary hasViewValuesPermission={false} canEditOptions={canEditOptions} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

it("exibe a tag quando outro agendamento ocupa parte do período", () => {
  expect(renderSummary([booking])).toContain("Data ocupada");
});

it("exibe a tag para uma visita que ocupa parte do período, mesmo se vinculada ao orçamento", () => {
  expect(renderSummary([{ ...booking, type: DateEventType.VISIT, proposalId: "proposal" }]))
    .toContain("Data ocupada");
});

it("ignora a própria reserva, outro espaço e um horário que começa no fim do evento", () => {
  expect(renderSummary([
    { ...booking, proposalId: "proposal" },
    { ...booking, venueId: "other-venue" },
    { ...booking, startDate: "2027-01-16T19:00:00.000Z" },
  ])).not.toContain("Data ocupada");
});

it("aguarda a consulta antes de indicar ocupação", () => {
  expect(renderSummary()).not.toContain("Data ocupada");
});

it("leva direto ao editor de opções quando há conflito e permissão", () => {
  const summary = renderSummary([booking], true);
  expect(summary).toContain("Montar opções");
  expect(summary).toContain('href="/proposal/proposal/edit?opcoes=1"');
  expect(renderSummary([booking])).not.toContain("Montar opções");
  expect(renderSummary([], true)).not.toContain("Montar opções");
});

it.each([
  { approved: true, type: ProposalType.EVENT },
  { approved: false, type: ProposalType.BARTER },
])("mostra apenas o aviso quando o orçamento não permite montar opções (%o)", (status) => {
  const summary = renderSummary([booking], true, { ...proposal, ...status });
  expect(summary).toContain("Data ocupada");
  expect(summary).not.toContain("Montar opções");
});
