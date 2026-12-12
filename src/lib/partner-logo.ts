export const PARTNER_LOGO_PICK_MAX_BYTES = 10 * 1024 * 1024;
export const PARTNER_LOGO_UPLOAD_MAX_BYTES = Math.floor(4.5 * 1024 * 1024);
export const PARTNER_LOGO_MAX_EDGE = 1024;
export const PARTNER_LOGO_TYPE_MESSAGE = "A logo precisa ser uma imagem";
export const PARTNER_LOGO_SIZE_MESSAGE = "A logo passa de 10 MB";
export const PARTNER_LOGO_REDUCE_MESSAGE = "Não foi possível reduzir a logo. Tente outra imagem.";

const LOGO_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export function partnerLogoPickError(file: { size: number; type: string }): string | null {
  if (!LOGO_TYPES.has(file.type)) return PARTNER_LOGO_TYPE_MESSAGE;
  if (file.size > PARTNER_LOGO_PICK_MAX_BYTES) return PARTNER_LOGO_SIZE_MESSAGE;
  return null;
}

export function fitLogoEdge(width: number, height: number, maxEdge = PARTNER_LOGO_MAX_EDGE) {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const longest = Math.max(safeWidth, safeHeight);
  if (longest <= maxEdge) return { width: safeWidth, height: safeHeight };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
  };
}

export type LogoBitmap = {
  width: number;
  height: number;
  image?: CanvasImageSource;
  close?: () => void;
};

export type LogoPainter = {
  decode: (file: Blob) => Promise<LogoBitmap>;
  paintJpeg: (bitmap: LogoBitmap, width: number, height: number) => Promise<Blob>;
};

const browserPainter: LogoPainter = {
  async decode(file) {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      image: bitmap,
      close: () => bitmap.close(),
    };
  },
  async paintJpeg(bitmap, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context || !bitmap.image) throw new Error("canvas");
    context.drawImage(bitmap.image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob) throw new Error("blob");
    return blob;
  },
};

export async function preparePartnerLogo(
  file: File,
  painter: LogoPainter = browserPainter,
): Promise<{ ok: true; file: File } | { ok: false; message: string }> {
  const message = partnerLogoPickError(file);
  if (message) return { ok: false, message };
  const bitmap = await painter.decode(file);
  try {
    const size = fitLogoEdge(bitmap.width, bitmap.height);
    const blob = await painter.paintJpeg(bitmap, size.width, size.height);
    if (blob.size > PARTNER_LOGO_UPLOAD_MAX_BYTES) {
      return { ok: false, message: PARTNER_LOGO_REDUCE_MESSAGE };
    }
    return { ok: true, file: new File([blob], "logo.jpg", { type: "image/jpeg" }) };
  } finally {
    bitmap.close?.();
  }
}
