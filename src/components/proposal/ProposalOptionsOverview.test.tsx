import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { ProposalOptionsOverview } from "./ProposalOptionsOverview";
import type { OptionEditorState, PublishedOption, PublishedOptions } from "@/services/proposal-options.service";
import { DateEventType } from "@/types/dateEvent";
import { ProposalType } from "@/types/proposal";

const option: PublishedOption = {
  id: "saturday", name: "Sábado", startDate: "2026-12-12T11:00:00Z", endDate: "2026-12-12T17:00:00Z",
  guestNumber: 50, exemptGuestCount: 0, extraHourCourtesyQuantity: 0, basePrice: 8000, extraHoursQty: 0,
  extraHourPrice: 0, minimumApplied: false, discountAmount: 0, totalAmount: 8400,
  services: [{ name: "Recepção", pricingType: "FIXED", unitPrice: 400, quantity: 1, courtesyQuantity: 0, amount: 400 }],
};

const proposal = {
  id: "proposal", venueId: "venue", type: ProposalType.EVENT, approved: false,
  startDate: new Date(option.startDate), endDate: new Date(option.endDate),
  optionSet: { publishedRevision: 1, selectedOptionId: option.id },
};

it("mostra skeleton enquanto as opções publicadas ainda não chegaram", () => {
  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ProposalOptionsOverview proposal={proposal} published canEdit showAmounts />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  expect(markup).toContain("animate-pulse");
  expect(markup).toContain("sr-only");
  expect(markup).toContain("Opções do orçamento");
  expect(markup).not.toContain("<p role=\"status\">Carregando opções…</p>");
});

it("destaca a escolha e aplica as permissões de edição e de valores", () => {
  const client = new QueryClient();
  client.setQueryData<PublishedOptions>(["published-proposal-options", "proposal"], {
    revision: 1, selectedOptionId: option.id, options: [option],
  });
  const render = (canEdit: boolean, showAmounts: boolean) => renderToStaticMarkup(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ProposalOptionsOverview proposal={proposal} published canEdit={canEdit} showAmounts={showAmounts} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const owner = render(true, true);
  expect(owner).toContain("Escolhida pelo cliente");
  expect(owner).toContain("8.400,00");
  expect(owner).toContain("/proposal/proposal/edit?opcoes=1");
  const viewer = render(false, false);
  expect(viewer).toContain("Recepção");
  expect(viewer).not.toContain("8.400,00");
  expect(viewer).not.toContain("Gerenciar opções");
});

it.each([false, true])("avalia as opções publicadas com conflito próprio: %s", (optionIsOccupied) => {
  const client = new QueryClient();
  const saturday = { ...option, startDate: "2026-12-19T11:00:00Z", endDate: "2026-12-19T17:00:00Z", services: [] };
  const sunday = { ...saturday, id: "sunday", name: "Domingo", startDate: "2026-12-20T11:00:00Z", endDate: "2026-12-20T17:00:00Z" };
  client.setQueryData<PublishedOptions>(["published-proposal-options", proposal.id], {
    revision: 1, selectedOptionId: null, options: [saturday, sunday],
  });
  client.setQueryData(["venue-date-events", proposal.venueId], [option, ...(optionIsOccupied ? [saturday] : [])]
    .map(({ startDate, endDate }) => ({
      venueId: proposal.venueId, proposalId: "other", type: DateEventType.EVENT, startDate, endDate,
    })));

  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ProposalOptionsOverview proposal={proposal} published canEdit showAmounts={false} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const [header, saturdayCard, sundayCard] = markup.split(/<li\b/);
  expect(header).toContain("Gerenciar opções");
  expect(header).not.toContain("Data ocupada");
  expect(saturdayCard).toContain("Sábado");
  expect(saturdayCard.includes("Data ocupada")).toBe(optionIsOccupied);
  expect(sundayCard).toContain("Domingo");
  expect(sundayCard).not.toContain("Data ocupada");
});

it("marca no card do rascunho o conflito de um evento que passa da meia-noite", () => {
  const client = new QueryClient();
  client.setQueryData(["venue-date-events", proposal.venueId], [{
    venueId: proposal.venueId, proposalId: "other", type: DateEventType.EVENT,
    startDate: "2026-12-13T00:30:00Z", endDate: "2026-12-13T02:00:00Z",
  }]);
  client.setQueryData<OptionEditorState>(["proposal-option-overview-draft", proposal.id], {
    revision: 1, publishedRevision: 0, selectedOptionId: null,
    options: [{
      id: "late-event", name: "Festa à noite", date: "2026-12-12", startHour: "22:00", endHour: "01:00",
      guestNumber: 50, serviceIds: [], serviceHours: [],
    }],
  });
  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ProposalOptionsOverview proposal={{ ...proposal, optionSet: { publishedRevision: 0, selectedOptionId: null } }}
          published={false} canEdit showAmounts />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const [header, card] = markup.split(/<li\b/);
  expect(header).toContain("Continuar edição");
  expect(header).not.toContain("Data ocupada");
  expect(card).toContain("Festa à noite");
  expect(card).toContain("Data ocupada");
  expect(markup.match(/href="\/proposal\/proposal\/edit\?opcoes=1"/g)).toHaveLength(1);
});
