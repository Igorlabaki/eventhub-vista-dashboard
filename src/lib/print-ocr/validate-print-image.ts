import { PRINT_IMAGE_LIMIT_BYTES, PRINT_IMAGE_LIMIT_PIXELS, printMessages } from "./print-messages";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type PrintImageCheck =
  | { ok: true; width: number; height: number }
  | { ok: false; message: string };

export function validatePrintImage(bytes: Uint8Array): PrintImageCheck {
  if (bytes.byteLength > PRINT_IMAGE_LIMIT_BYTES) {
    return { ok: false, message: printMessages.tooLarge };
  }
  const size = pngSize(bytes) ?? jpegSize(bytes);
  if (!size) {
    return { ok: false, message: printMessages.notImage };
  }
  if (size.width > PRINT_IMAGE_LIMIT_PIXELS || size.height > PRINT_IMAGE_LIMIT_PIXELS || size.width > PRINT_IMAGE_LIMIT_PIXELS / size.height) {
    return { ok: false, message: printMessages.tooManyPixels };
  }
  return { ok: true, width: size.width, height: size.height };
}

function pngSize(bytes: Uint8Array) {
  if (bytes.byteLength < 24) return null;
  for (let index = 0; index < PNG_SIGNATURE.length; index += 1) {
    if (bytes[index] !== PNG_SIGNATURE[index]) return null;
  }
  if (ascii(bytes, 12, 4) !== "IHDR") return null;
  const width = uint32be(bytes, 16);
  const height = uint32be(bytes, 20);
  if (width < 1 || height < 1) return null;
  return { width, height };
}

function jpegSize(bytes: Uint8Array) {
  if (bytes.byteLength < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 1 < bytes.byteLength) {
    if (bytes[offset] !== 0xff) return null;
    while (offset < bytes.byteLength && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.byteLength) return null;
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }
    if (offset + 1 >= bytes.byteLength) return null;
    const length = (bytes[offset] << 8) | bytes[offset + 1];
    if (length < 2 || offset + length > bytes.byteLength) return null;
    const isStartOfFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStartOfFrame) {
      if (length < 7) return null;
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
      if (width < 1 || height < 1) return null;
      return { width, height };
    }
    offset += length;
  }
  return null;
}

function uint32be(bytes: Uint8Array, offset: number) {
  return (((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0);
}

function ascii(bytes: Uint8Array, offset: number, length: number) {
  let text = "";
  for (let index = 0; index < length; index += 1) {
    text += String.fromCharCode(bytes[offset + index]);
  }
  return text;
}
