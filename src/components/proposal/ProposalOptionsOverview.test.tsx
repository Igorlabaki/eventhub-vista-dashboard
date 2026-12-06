import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { ProposalOptionsOverview } from "./ProposalOptionsOverview";
import type { PublishedOption, PublishedOptions } from "@/services/proposal-options.service";

const option: PublishedOption = {
  id: "saturday", name: "Sábado", startDate: "2026-12-12T11:00:00Z", endDate: "2026-12-12T17:00:00Z",
  guestNumber: 50, exemptGuestCount: 0, extraHourCourtesyQuantity: 0, basePrice: 8000, extraHoursQty: 0,
  extraHourPrice: 0, minimumApplied: false, discountAmount: 0, totalAmount: 8400,
  services: [{ name: "Recepção", pricingType: "FIXED", unitPrice: 400, quantity: 1, courtesyQuantity: 0, amount: 400 }],
};

it("destaca a escolha e aplica as permissões de edição e de valores", () => {
  const client = new QueryClient();
  client.setQueryData<PublishedOptions>(["published-proposal-options", "proposal"], {
    revision: 1, selectedOptionId: option.id, options: [option],
  });
  const render = (canEdit: boolean, showAmounts: boolean) => renderToStaticMarkup(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ProposalOptionsOverview proposalId="proposal" published canEdit={canEdit} showAmounts={showAmounts} />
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
