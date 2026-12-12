import { createCanvas } from "@napi-rs/canvas";
import { AxiosError } from "axios";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/ui/success-toast", () => ({ showSuccessToast: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));
import {
  fitLogoEdge,
  PARTNER_LOGO_PICK_MAX_BYTES,
  PARTNER_LOGO_SIZE_MESSAGE,
  PARTNER_LOGO_TYPE_MESSAGE,
  PARTNER_LOGO_UPLOAD_MAX_BYTES,
  preparePartnerLogo,
  type LogoPainter,
} from "./partner-logo";
import { userFacingError } from "./user-feedback";

const API_SIZE_MESSAGE = "A logo é maior que 5 MB.";

function fileOf(size: number, type = "image/jpeg") {
  return new File([new Uint8Array(size)], "foto.jpg", { type });
}

function painter(width: number, height: number): LogoPainter & { painted: { width: number; height: number } | null } {
  const state = { painted: null as { width: number; height: number } | null };
  return {
    get painted() {
      return state.painted;
    },
    async decode() {
      return { width, height };
    },
    async paintJpeg(_bitmap, targetWidth, targetHeight) {
      state.painted = { width: targetWidth, height: targetHeight };
      const canvas = createCanvas(targetWidth, targetHeight);
      const jpeg = canvas.toBuffer("image/jpeg", 80);
      return new Blob([jpeg], { type: "image/jpeg" });
    },
  };
}

describe("preparePartnerLogo", () => {
  it("recusa tipo fora da lista e foto acima de 10 MB sem desenhar", async () => {
    const draw = painter(4000, 3000);
    const svg = await preparePartnerLogo(fileOf(100, "image/svg+xml"), draw);
    const huge = await preparePartnerLogo(fileOf(PARTNER_LOGO_PICK_MAX_BYTES + 1), draw);
    expect(svg).toEqual({ ok: false, message: PARTNER_LOGO_TYPE_MESSAGE });
    expect(huge).toEqual({ ok: false, message: PARTNER_LOGO_SIZE_MESSAGE });
    expect(draw.painted).toBeNull();
  });

  it("reduz foto entre 5 e 10 MB para jpeg abaixo de 4,5 MB", async () => {
    const draw = painter(4000, 3000);
    const prepared = await preparePartnerLogo(fileOf(6 * 1024 * 1024), draw);
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(draw.painted).toEqual({ width: 1024, height: 768 });
    expect(prepared.file.type).toBe("image/jpeg");
    expect(prepared.file.size).toBeLessThan(PARTNER_LOGO_UPLOAD_MAX_BYTES);
    expect(prepared.file.size).toBeLessThan(6 * 1024 * 1024);
  });

  it("aceita exatamente 10 MB e nao aumenta foto que ja cabe", () => {
    expect(fitLogoEdge(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitLogoEdge(4000, 2000)).toEqual({ width: 1024, height: 512 });
    expect(PARTNER_LOGO_PICK_MAX_BYTES).toBe(10 * 1024 * 1024);
  });

  it("mostra a frase de 5 MB da API em vez do aviso generico", () => {
    const error = new AxiosError("Request failed with status code 400", "400", undefined, undefined, {
      data: { message: API_SIZE_MESSAGE },
      status: 400,
      statusText: "",
      headers: {},
      config: {} as never,
    });
    expect(userFacingError(error, "Erro ao cadastrar parceiro. Tente novamente mais tarde.").description).toBe(API_SIZE_MESSAGE);
  });
});

describe("preparePartnerLogo guarda a escolha de 10 MB", () => {
  it("deixa passar o arquivo no limite", async () => {
    const draw = painter(100, 100);
    const spy = vi.spyOn(draw, "decode");
    const prepared = await preparePartnerLogo(fileOf(PARTNER_LOGO_PICK_MAX_BYTES), draw);
    expect(prepared.ok).toBe(true);
    expect(spy).toHaveBeenCalledOnce();
  });
});
