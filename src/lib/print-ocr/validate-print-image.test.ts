import { describe, expect, it } from "vitest";
import { PRINT_IMAGE_LIMIT_BYTES, PRINT_IMAGE_LIMIT_PIXELS, printMessages } from "./print-messages";
import { validatePrintImage } from "./validate-print-image";

describe("validação do print antes de decodificar", () => {
  it("lê largura e altura do PNG pelo cabeçalho", () => {
    const checked = validatePrintImage(png(320, 180));
    expect(checked).toEqual({ ok: true, width: 320, height: 180 });
  });

  it("lê largura e altura do JPEG pelo quadro, depois de um segmento anterior", () => {
    const checked = validatePrintImage(jpeg(640, 480));
    expect(checked).toEqual({ ok: true, width: 640, height: 480 });
  });

  it("recusa arquivo que não é PNG nem JPEG", () => {
    const checked = validatePrintImage(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0, 0, 0, 0]));
    expect(checked).toEqual({ ok: false, message: printMessages.notImage });
  });

  it("recusa mais de 10 MB sem depender do conteúdo", () => {
    const checked = validatePrintImage(new Uint8Array(PRINT_IMAGE_LIMIT_BYTES + 1));
    expect(checked).toEqual({ ok: false, message: printMessages.tooLarge });
  });

  it("recusa mais de 16 megapixels lendo só o cabeçalho", () => {
    const checked = validatePrintImage(png(4000, 4001));
    expect(checked).toEqual({ ok: false, message: printMessages.tooManyPixels });
    expect(4000 * 4000).toBe(PRINT_IMAGE_LIMIT_PIXELS);
    expect(validatePrintImage(png(4000, 4000))).toEqual({ ok: true, width: 4000, height: 4000 });
  });
});

function png(width: number, height: number) {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  bytes.set([0, 0, 0, 13], 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  writeUint32(bytes, 16, width);
  writeUint32(bytes, 20, height);
  return bytes;
}

function jpeg(width: number, height: number) {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x04, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    height >> 8, height & 0xff,
    width >> 8, width & 0xff,
    0x01, 0x01, 0x11, 0x00,
  ]);
}

function writeUint32(bytes: Uint8Array, offset: number, value: number) {
  bytes[offset] = (value >>> 24) & 0xff;
  bytes[offset + 1] = (value >>> 16) & 0xff;
  bytes[offset + 2] = (value >>> 8) & 0xff;
  bytes[offset + 3] = value & 0xff;
}
