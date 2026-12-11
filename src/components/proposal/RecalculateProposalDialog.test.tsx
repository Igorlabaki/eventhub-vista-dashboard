import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AxiosError } from "axios";
import { recalculateFailureMessage } from "@/lib/public-recalculate-error";
import { RecalculateProposalForm } from "./RecalculateProposalDialog";

const base = {
  open: true,
  onOpenChange: () => undefined,
  proposalId: "proposal-1",
  startDate: "2026-11-20T14:00:00.000Z",
  endDate: "2026-11-20T20:00:00.000Z",
  guestNumber: 29,
  approved: false,
  paid: false,
  onSaved: () => undefined,
};

function markup(extra: Partial<ComponentProps<typeof RecalculateProposalForm>> = {}) {
  return renderToStaticMarkup(<RecalculateProposalForm {...base} {...extra} />);
}

it("abre com inicio e fim atuais e sem o campo de horas", () => {
  const html = markup({ openingHour: "10:00", closingHour: "22:00" });
  expect(html).toContain("Horário de início");
  expect(html).toContain("Horário de fim");
  expect(html).toContain("Horário disponível: 10:00 - 22:00");
  expect(html).toContain('value="10:00"');
  expect(html).toContain('value="22:00"');
  expect(html).toContain('value="14:00"');
  expect(html).not.toContain('value="09:30"');
  expect(html).not.toContain('value="22:30"');
  expect(html).not.toContain("Horas de locação");
});

it("sem faixa da casa lista o dia inteiro", () => {
  const html = markup();
  expect(html).toContain('value="00:00"');
  expect(html).toContain('value="23:30"');
  expect(html).not.toContain("Horário disponível:");
});

it("mostra o relogio gravado fora da faixa", () => {
  const html = markup({
    openingHour: "10:00",
    closingHour: "22:00",
    startDate: "2026-11-20T08:00:00.000Z",
    endDate: "2026-11-20T09:00:00.000Z",
  });
  expect(html).toContain('value="08:00"');
  expect(html).toContain('value="09:00"');
});

it("faixa vazia avisa a equipe e nao deixa enviar", () => {
  const html = markup({ openingHour: "18:00", closingHour: "02:00" });
  expect(html).toContain("O horário da casa não forma uma faixa no mesmo dia. Para mudar o horário, fale com a equipe.");
  expect(html).toMatch(/<button[^>]*disabled/);
});

it("erro de rede do recálculo vira a frase de tentar de novo", () => {
  const error = new AxiosError("Network Error", "ERR_NETWORK");
  expect(recalculateFailureMessage(error)).toBe("Sem conexão. Verifique a internet e tente novamente.");
});

it("erro 400 do servidor vira o texto do alerta", () => {
  const error = new AxiosError(
    "fail",
    "400",
    undefined,
    undefined,
    { data: { message: "O horário precisa ficar entre 10:00 e 22:00." }, status: 400, statusText: "Bad Request", headers: {}, config: {} as never },
  );
  expect(recalculateFailureMessage(error)).toBe("O horário precisa ficar entre 10:00 e 22:00.");
});
