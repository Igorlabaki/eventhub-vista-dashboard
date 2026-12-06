import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProposalOptionBallot } from "./ProposalOptionBallot";
import { optionMoney } from "@/lib/published-proposal-option";

const venue = { name: "Espaço de teste", logoUrl: "/logo.png" };
const poll = {
  question: "Qual data você prefere?",
  showPrices: false,
  deadline: "2026-12-10T19:00:00.000Z",
  closed: false,
  options: [
    {
      id: "saturday", name: "Sábado", startDate: "2026-12-12T15:00:00.000Z", endDate: "2026-12-12T21:00:00.000Z",
      guestNumber: 50, extraHourCourtesyQuantity: 1, totalAmount: 2700,
      services: [{ name: "Recepção", courtesyQuantity: 1 }],
    },
  ],
};

describe("prévia da votação", () => {
  it("mostra a cédula com pergunta e prazo e desativa o voto", () => {
    const html = renderToStaticMarkup(<ProposalOptionBallot poll={poll} venue={venue} />);
    expect(html).toContain("Qual data você prefere?");
    expect(html).toContain("Votar em Sábado");
    expect(html).toContain("Vote até");
    expect(html).toMatch(/<button[^>]*disabled=""/);
  });

  it("exibe o valor só quando a configuração permite", () => {
    const hidden = renderToStaticMarkup(<ProposalOptionBallot poll={poll} venue={venue} />);
    const shown = renderToStaticMarkup(<ProposalOptionBallot poll={{ ...poll, showPrices: true }} venue={venue} />);
    const formattedPrice = optionMoney(poll.options[0].totalAmount);
    expect(hidden).not.toContain(formattedPrice);
    expect(shown).toContain(formattedPrice);
  });

  it("marca o card já votado e permite escolher outro enquanto a enquete está aberta", () => {
    const open = { ...poll, options: [...poll.options, { ...poll.options[0], id: "sunday", name: "Domingo" }] };
    const voting = { activeVote: "saturday", error: "", onVote: () => undefined };
    const html = renderToStaticMarkup(<ProposalOptionBallot poll={open} venue={venue} voting={voting} />);
    expect(html).toContain('aria-label="Votar em Sábado" aria-pressed="true" aria-disabled="true"');
    expect(html).toContain('aria-label="Votar em Domingo" aria-pressed="false" aria-disabled="false"');
    expect(html).not.toContain('type="submit"');
    const closed = renderToStaticMarkup(<ProposalOptionBallot poll={{ ...open, closed: true }} venue={venue} voting={voting} />);
    expect(closed).toContain("Seu voto");
    expect(closed).not.toContain("<button");
  });

  it("exibe a opção confirmada separadamente do voto do convidado", () => {
    const html = renderToStaticMarkup(<ProposalOptionBallot poll={{ ...poll, closed: true }} venue={venue}
      confirmedOptionName="Domingo" voting={{ activeVote: "saturday", error: "", onVote: () => undefined }} />);
    expect(html).toContain("Opção confirmada");
    expect(html).toContain("Domingo");
    expect(html).toContain("Seu voto: Sábado");
  });

  it("exibe a opção mais votada apenas na enquete encerrada", () => {
    const result = { leadingOptionIds: ["saturday"], highestCount: 3 };
    const closed = renderToStaticMarkup(<ProposalOptionBallot poll={{ ...poll, closed: true, result }} venue={venue} />);
    expect(closed).toMatch(/Opção mais votada.*Sábado.*3 votos/);
    const open = renderToStaticMarkup(<ProposalOptionBallot poll={{ ...poll, result }} venue={venue} />);
    expect(open).not.toContain("Opção mais votada");
  });
});
