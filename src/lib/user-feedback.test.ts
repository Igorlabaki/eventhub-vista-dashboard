import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { showSuccessToast } from "@/components/ui/success-toast";
import { toast } from "@/hooks/use-toast";
import { notifyError, notifySuccess, userFacingError } from "./user-feedback";

vi.mock("@/components/ui/success-toast", () => ({ showSuccessToast: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

const SAVE = "Não foi possível salvar. Tente novamente.";

function httpError(status: number, data?: { message?: string; title?: string }, message?: string) {
  return new AxiosError(
    message ?? `Request failed with status code ${status}`,
    String(status),
    undefined,
    undefined,
    { data, status, statusText: "", headers: {}, config: {} as never },
  );
}

describe("userFacingError", () => {
  it("preserva frase pronta e descarta título genérico", () => {
    const facing = userFacingError(
      httpError(400, { title: "Erro", message: "O horário precisa ficar entre 10:00 e 22:00." }),
      SAVE,
    );
    expect(facing.title).toBeUndefined();
    expect(facing.description).toBe("O horário precisa ficar entre 10:00 e 22:00.");
  });

  it("traduz Network Error", () => {
    const error = new AxiosError("Network Error", "ERR_NETWORK");
    expect(userFacingError(error, SAVE).description).toBe("Sem conexão. Verifique a internet e tente novamente.");
  });

  it("traduz 500", () => {
    expect(userFacingError(httpError(500), SAVE).description).toBe("O serviço não respondeu. Tente novamente.");
  });

  it("traduz 403 e 404", () => {
    expect(userFacingError(httpError(403), SAVE).description).toBe("Você não tem permissão para esta ação.");
    expect(userFacingError(httpError(404), SAVE).description).toBe("Não encontramos o que você pediu.");
  });

  it("traduz 409 sem frase pronta", () => {
    expect(userFacingError(httpError(409, { message: "Conflict" }), SAVE).description).toBe(
      "Esse registro entrou em conflito. Atualize a página e tente novamente.",
    );
  });

  it("usa o fallback de salvar quando a mensagem não está pronta", () => {
    expect(userFacingError(httpError(400, { message: "Request failed with status code 400" }), SAVE).description).toBe(SAVE);
    expect(userFacingError(httpError(401), SAVE).description).toBe(SAVE);
  });

  it("não usa título Erro no lugar da frase pronta", () => {
    const facing = userFacingError("Não foi possível salvar o vendedor.", SAVE);
    expect(facing.title).toBeUndefined();
    expect(facing.description).toBe("Não foi possível salvar o vendedor.");
  });
});

describe("notifySuccess e notifyError", () => {
  beforeEach(() => {
    vi.mocked(showSuccessToast).mockClear();
    vi.mocked(toast).mockClear();
  });

  it("abre o popup uma vez quando o único texto é o título", () => {
    notifySuccess({ title: "Salvo" });
    expect(showSuccessToast).toHaveBeenCalledExactlyOnceWith({
      title: undefined,
      description: "Salvo",
      duration: undefined,
    });
  });

  it("omite o popup quando título e descrição estão vazios", () => {
    notifySuccess({ title: " ", description: " " });
    expect(showSuccessToast).not.toHaveBeenCalled();
  });

  it("abre o toast destrutivo com o fallback", () => {
    notifyError(httpError(400, { title: "Erro", message: "bad" }), { title: "Erro", fallback: SAVE });
    expect(toast).toHaveBeenCalledWith({
      title: undefined,
      description: SAVE,
      variant: "destructive",
      duration: 3500,
    });
  });
});
