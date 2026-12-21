import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { documentationError, documentationKindLabel } from "./api";

function httpError(status: number, code: string) {
  return new AxiosError("fail", String(status), undefined, undefined, {
    data: { code, message: "backend" }, status, statusText: "", headers: {}, config: {} as never,
  });
}

describe("mensagens da Documentação", () => {
  it("usa o texto da matriz para colisão, sessão e origem alterada", () => {
    expect(documentationError(httpError(409, "FILE_NAME_TAKEN"), "fallback").message)
      .toBe("Já existe um arquivo com esse nome nesta pasta. Quer guardar os dois?");
    expect(documentationError(httpError(401, ""), "fallback").message)
      .toBe("Sua sessão expirou. Entre de novo para continuar.");
    expect(documentationError(httpError(409, "SOURCE_CHANGED"), "fallback").message)
      .toBe("O arquivo mudou na origem. Abra o registro para adicionar a versão atual.");
  });

  it("marca falha de rede como incerta e descreve o tipo do arquivo", () => {
    expect(documentationError(new AxiosError("Network Error", "ERR_NETWORK"), "fallback")).toMatchObject({
      uncertain: true, message: "O envio foi interrompido. Você pode tentar novamente.",
    });
    expect(documentationKindLabel("PAYMENT_RECEIPT")).toBe("Comprovante de pagamento");
    expect(documentationKindLabel("DIRECT_UPLOAD", "application/xml")).toBe("XML");
  });
});
