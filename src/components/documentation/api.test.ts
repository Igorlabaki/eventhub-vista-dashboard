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
    expect(documentationError(httpError(422, "EMPTY_FILE"), "fallback").message)
      .toBe("O arquivo está vazio. Escolha outro.");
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
      expect(config?.headers).toMatchObject({
        "Idempotency-Key": "chave", "Content-Type": "multipart/form-data",
      });
      expect(JSON.parse(form.get("command"))).toEqual({ destination: { folderId: "pasta" }, name: name ?? file.name });
      const uploaded = form.get("file") as File;
      expect(uploaded.name).toBe(file.name);
      expect(uploaded.type).toBe(file.type);
      expect(await uploaded.text()).toBe("conteúdo");
    } finally {
      post.mockRestore();
    }
  });

  it("não transforma o arquivo em JSON no cliente HTTP", async () => {
    const previousAdapter = api.defaults.adapter;
    let sent: unknown;
    vi.stubGlobal("localStorage", { getItem: () => null });
    api.defaults.adapter = async (config) => {
      sent = config.data;
      return { data: { folderId: "pasta", items: [] }, status: 200, statusText: "OK", headers: {}, config };
    };
    try {
      const file = new File(["conteúdo"], "original.pdf", { type: "application/pdf" });
      await uploadDocumentation("espaço", "chave", file, { destination: { folderId: "pasta" } }, vi.fn());
      expect(typeof sent).not.toBe("string");
      expect(sent).toBeInstanceOf(FormData);
      const form = sent as FormData;
      expect(JSON.parse(String(form.get("command")))).toEqual({
        destination: { folderId: "pasta" }, name: file.name,
      });
      expect(await (form.get("file") as File).text()).toBe("conteúdo");
    } finally {
      api.defaults.adapter = previousAdapter;
      vi.unstubAllGlobals();
    }
  });
});
