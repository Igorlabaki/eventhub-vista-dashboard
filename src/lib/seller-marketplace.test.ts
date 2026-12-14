import { describe, expect, it } from "vitest";
import { getSellerReturnPath, toBasisPoints } from "./seller-marketplace";

describe("formulário de comissão", () => {
  it.each([["8,50", 850], ["0", 0], ["100", 10000], ["100,01", null], ["0,001", null], ["-1", null], ["1e1", null], ["", null]])(
    "converte %s sem arredondar a taxa negociada", (value, expected) => expect(toBasisPoints(value)).toBe(expected),
  );
});

describe("retorno após login do vendedor", () => {
  const search = (value: string) => `?voltar=${encodeURIComponent(value)}`;
  it("retoma um relatório da área do vendedor", () => {
    expect(getSellerReturnPath(search("/vendedor/casa/relatorios?ano=2026"))).toBe("/vendedor/casa/relatorios?ano=2026");
  });
  it.each(["//third.example/vendedor", "/vendedor/../../login", "/vendedor/entrar", "/vendedor/../vendedor/entrar", "/venue/casa/sellers"])(
    "descarta destino fora da área ou que reabre a tela de entrada: %s",
    (path) => expect(getSellerReturnPath(search(path))).toBe("/vendedor"),
  );
});
