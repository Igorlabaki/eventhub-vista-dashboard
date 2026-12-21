import { AxiosError } from "axios";
import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/axios";
import { documentationError, documentationKindLabel, uploadDocumentation } from "./api";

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

describe("envio de arquivos da Documentação", () => {
  it.each([undefined, "Certidão municipal.pdf"])("envia o nome de exibição %s sem trocar o arquivo original", async (name) => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { folderId: "pasta", items: [] } });
    try {
      const file = new File(["conteúdo"], "original.pdf", { type: "application/pdf" });
      await uploadDocumentation("espaço", "chave", file, { destination: { folderId: "pasta" }, name }, vi.fn());

      const [url, form, config] = post.mock.calls[0];
      expect(url).toBe("/venues/espa%C3%A7o/documentation/uploads");
      expect(config?.headers).toMatchObject({ "Idempotency-Key": "chave" });
      expect(JSON.parse(form.get("command"))).toEqual({ destination: { folderId: "pasta" }, name: name ?? file.name });
      const uploaded = form.get("file") as File;
      expect(uploaded.name).toBe(file.name);
      expect(uploaded.type).toBe(file.type);
      expect(await uploaded.text()).toBe("conteúdo");
    } finally {
      post.mockRestore();
    }
  });
});
