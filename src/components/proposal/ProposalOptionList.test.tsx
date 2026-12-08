import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ProposalOptionList } from "./ProposalOptionList";
import { findPublishedOption, proposalWithPublishedOption } from "@/lib/published-proposal-option";
import type { PublishedOption } from "@/services/proposal-options.service";
import type { Proposal } from "@/types/proposal";

const day: PublishedOption = {
  id: "day", name: "Sábado", startDate: "2026-12-12T18:00:00Z", endDate: "2026-12-12T22:00:00Z",
  guestNumber: 50, exemptGuestCount: 2, extraHourCourtesyQuantity: 1, basePrice: 5000,
  extraHourPrice: 250, extraHoursQty: 0, minimumApplied: false, discountAmount: 0, totalAmount: 5800,
  services: [{ serviceId: "sound", name: "Som", amount: 800, unitPrice: 800, quantity: 2, courtesyQuantity: 1, pricingType: "FIXED" }],
};

describe("seletor público", () => {
  it("exibe condições específicas e navegação sem preços", () => {
    const openOption = vi.fn();
    const html = renderToStaticMarkup(<MemoryRouter>
      <ProposalOptionList options={[day]} detailHref={(id) => `?opcao=${id}&versao=2`} openOption={openOption}
        house={{ name: "AR756", maxGuest: 120, hasOvernightStay: false, checkIn: null, checkOut: null,
          minimumNights: null, openingHour: "10:00", closingHour: "22:00" }}
        cardStyle={{ backgroundColor: "#000000", color: "#ffffff" }} />
    </MemoryRouter>);
    expect(html).toContain("Sábado");
    expect(html).toContain("50 pessoas");
    expect(html).toContain("Data do evento");
    expect(html).toMatch(/<h2[^>]*>Sábado<\/h2>/);
    expect(html).not.toMatch(/Seu evento na AR756|Capacidade do espaço|Horário de funcionamento/);
    expect(html).toContain("Serviços incluídos");
    expect(html).toContain("Confira o que está incluído nesta opção.");
    expect(html).toContain("background-color:#000000;color:#ffffff");
    expect(html).toContain("Som · 1 de cortesia");
    expect(html).toContain("Ver orçamento: Sábado");
    expect(html.indexOf("Ver orçamento")).toBeLessThan(html.indexOf("Serviços incluídos"));
    expect(html).toContain("?opcao=day&amp;versao=2");
    expect(html).not.toMatch(/R\$|5\.800|800,00/);
    expect(openOption).not.toHaveBeenCalled();
  });

  it("resolve só a opção da versão aberta e usa sua composição no orçamento completo", () => {
    const stay = { ...day, id: "stay", name: "Pernoite", endDate: "2026-12-13T12:00:00Z",
      guestNumber: 20, totalAmount: 4000, services: [] };
    const data = { options: [day, stay], revision: 2, selectedOptionId: null };
    expect(findPublishedOption(data, "stay", "1")).toBeUndefined();
    expect(findPublishedOption(data, "other", "2")).toBeUndefined();
    const base = { id: "proposal", venueId: "venue", createdAt: new Date(), guestNumber: 80, totalAmount: 9000 } as Proposal;
    const projection = proposalWithPublishedOption(base, findPublishedOption(data, "stay", "2")!);
    expect(projection).toMatchObject({ id: base.id, guestNumber: 20, totalAmount: 4000, proposalServices: [] });
    expect(projection.endDate.toISOString()).toBe("2026-12-13T12:00:00.000Z");
    expect(proposalWithPublishedOption(base, day).proposalServices[0]).toMatchObject({
      id: "sound", amount: 800, courtesyQuantity: 1, service: { name: "Som" },
    });
    expect(base.totalAmount).toBe(9000);
  });

  it("projeta cardápio e meias da opção publicada na apresentação", () => {
    const menu = [{ name: "Sobremesas", items: [{ name: "Pudim" }] }];
    const option = { ...day, services: [{ ...day.services[0], pricingType: "PER_PERSON", halfQuantity: 2, menu }] };
    const proposal = { id: "proposal", venueId: "venue", createdAt: new Date() } as Proposal;
    expect(proposalWithPublishedOption(proposal, option).proposalServices[0]).toMatchObject({
      halfQuantity: 2,
      menu,
    });
  });
});
