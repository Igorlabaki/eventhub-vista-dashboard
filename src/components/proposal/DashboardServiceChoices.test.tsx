import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardServiceChoices, type DashboardServiceChoice } from "./DashboardServiceChoices";

const services: DashboardServiceChoice[] = [
  { id: "limpeza", name: "Limpeza", price: 300, pricingType: "FIXED", rpaRequired: true, rpaMinPeople: 1 },
  { id: "recepcao", name: "Recepcionista", price: 300, pricingType: "FIXED" },
  { id: "led", name: "Painel de Led", price: 250, pricingType: "PER_HOUR" },
  { id: "garcom", name: "Garçom", price: 80, pricingType: "PER_PERSON" },
];

const base = {
  services,
  guestNumber: 40,
  selectedIds: ["limpeza", "recepcao", "led", "garcom"],
  hoursInput: { led: "5" },
  hourErrors: {},
  courtesyInput: { limpeza: "1", led: "2", garcom: "3" },
  onToggle: () => undefined,
  onHoursChange: () => undefined,
  onCourtesyChange: () => undefined,
  onPriceChange: () => undefined,
};

function html(node: ReactElement) {
  return renderToStaticMarkup(node);
}

describe("lista de serviços do painel", () => {
  it("alinha cortesia e ajustar preço nas mesmas colunas", () => {
    const markup = html(<DashboardServiceChoices {...base} />);
    expect(markup).toContain("sm:grid-cols-[minmax(0,1fr)_13.5rem_8.75rem]");
    expect(markup).toContain("justify-end gap-2 text-xs");
    expect(markup).toContain("Ajustar preço de Limpeza");
    expect(markup).toContain("Ajustar preço de Recepcionista");
    expect(markup).toContain("h-8 px-2 text-xs font-normal");
    expect(markup).not.toContain("sm:w-52");
  });

  it("empilha horas e cortesia do serviço por hora e por pessoa", () => {
    const markup = html(<DashboardServiceChoices {...base} hourErrors={{ led: "Informe as horas." }} courtesyErrors={{ led: "Cortesia inválida." }} />);
    expect(markup).toContain("Quantas horas?");
    expect(markup).toContain('value="5"');
    expect(markup).toContain("Horas de cortesia");
    expect(markup).toContain("Pessoas de cortesia");
    expect(markup).toContain("Informe as horas.");
    expect(markup).toContain("Cortesia inválida.");
    expect(markup).toContain("Ajustar preço de Painel de Led");
  });

  it("esconde cortesia e preço quando o serviço está desmarcado", () => {
    const markup = html(<DashboardServiceChoices {...base} selectedIds={["limpeza"]} />);
    expect(markup).toContain("Ajustar preço de Limpeza");
    expect(markup).not.toContain("Ajustar preço de Recepcionista");
    expect(markup.match(/Cortesia/g)?.length).toBe(1);
  });

  it("abre o preço negociado embaixo da linha e tira o botão daquela linha", () => {
    const markup = html(<DashboardServiceChoices {...base} priceInputs={{ led: "180,00" }} />);
    expect(markup).toContain("Preço negociado · Painel de Led");
    expect(markup).toContain('value="180,00"');
    expect(markup).not.toContain("Ajustar preço de Painel de Led");
    expect(markup).toContain("Ajustar preço de Limpeza");
  });

  it("sem ajuste de preço mantém a cortesia e não reserva a coluna do botão", () => {
    const markup = html(<DashboardServiceChoices {...base} onPriceChange={undefined} />);
    expect(markup).toContain("sm:grid-cols-[minmax(0,1fr)_13.5rem]");
    expect(markup).not.toContain("8.75rem");
    expect(markup).not.toContain("Ajustar preço");
    expect(markup).toContain("Cortesia");
  });
});
