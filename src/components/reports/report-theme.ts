export type VenueBranding = {
  venueName: string;
  slogan?: string | null;
  logoUrl?: string | null;
  proposalPrimaryColor?: string | null;
  proposalSecondaryColor?: string | null;
  proposalTextColor?: string | null;
};

export type ReportLogo = {
  dataUrl: string;
  width: number;
  height: number;
};

export type ReportTheme = {
  logo: ReportLogo | null;
  venueName: string;
  slogan: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  primaryLight: string;
  primaryDark: string;
  textPrimary: string;
  textSecondary: string;
  background: string;
  surface: string;
  border: string;
  chartPalette: string[];
  chartPrimary: string;
  titleColor: string;
  onPrimary: string;
  comparison: string;
  success: string;
  warning: string;
  error: string;
};

export type LogoLoader = (url: string) => Promise<ReportLogo | null>;

export const EVENTHUB_REPORT_BRAND = {
  primary: "#6366f1",
  secondary: "#818cf8",
  text: "#111827",
  background: "#f6f4ef",
} as const;

export const REPORT_PAPER = EVENTHUB_REPORT_BRAND.background;

export const SAFETY_NEUTRALS = {
  primary: "#334155",
  secondary: "#64748b",
  text: "#111827",
  background: "#ffffff",
  muted: "#64748b",
  border: "#e2e8f0",
  surface: "#f8fafc",
} as const;

export const SEMANTIC_COLORS = {
  success: "#059669",
  warning: "#d97706",
  error: "#dc2626",
} as const;

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseHex(value?: string | null): string | undefined {
  const color = value?.trim();
  if (!color || !HEX.test(color)) return undefined;
  const raw = color.slice(1);
  const full = raw.length === 3 ? [...raw].map((channel) => channel.repeat(2)).join("") : raw;
  return `#${full.toLowerCase()}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = parseHex(hex) ?? SAFETY_NEUTRALS.primary;
  return [
    Number.parseInt(value.slice(1, 3), 16),
    Number.parseInt(value.slice(3, 5), 16),
    Number.parseInt(value.slice(5, 7), 16),
  ];
}

function channelLuminance(channel: number) {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string) {
  const [red, green, blue] = hexToRgb(hex);
  return channelLuminance(red) * 0.2126 + channelLuminance(green) * 0.7152 + channelLuminance(blue) * 0.0722;
}

export function contrastRatio(foreground: string, background: string) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

export function getContrastColor(background: string, preferredText?: string | null) {
  const surface = parseHex(background) ?? EVENTHUB_REPORT_BRAND.background;
  const preferred = parseHex(preferredText);
  if (preferred && contrastRatio(preferred, surface) >= 4.5) return preferred;
  const light = "#ffffff";
  const dark = EVENTHUB_REPORT_BRAND.text;
  return contrastRatio(light, surface) >= contrastRatio(dark, surface) ? light : dark;
}

export function mixHex(from: string, to: string, amount: number) {
  const start = hexToRgb(from);
  const end = hexToRgb(to);
  const weight = Math.min(1, Math.max(0, amount));
  const mixed = start.map((channel, index) => Math.round(channel + (end[index] - channel) * weight));
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function ensureContrast(color: string, background: string, minimum: number) {
  let current = parseHex(color) ?? SAFETY_NEUTRALS.primary;
  for (let step = 0; step < 16; step += 1) {
    if (contrastRatio(current, background) >= minimum) return current;
    current = mixHex(current, "#000000", 0.16);
  }
  if (contrastRatio(SAFETY_NEUTRALS.text, background) >= minimum) return SAFETY_NEUTRALS.text;
  return contrastRatio("#000000", background) >= contrastRatio("#ffffff", background) ? "#000000" : "#ffffff";
}

function uniqueColors(colors: string[]) {
  return [...new Set(colors.map((color) => parseHex(color) ?? color))];
}

export function generateBrandPalette(primary: string, secondary: string) {
  const background = EVENTHUB_REPORT_BRAND.background;
  return uniqueColors([
    ensureContrast(primary, background, 3),
    ensureContrast(secondary, background, 3),
    ensureContrast(mixHex(primary, "#000000", 0.28), background, 3),
    ensureContrast(mixHex(secondary, "#000000", 0.22), background, 3),
    ensureContrast(mixHex(primary, secondary, 0.5), background, 3),
    ensureContrast(mixHex(primary, "#ffffff", 0.18), background, 3),
  ]);
}

export function fitLogoInBox(width: number, height: number, maxWidth: number, maxHeight: number) {
  const safeWidth = Math.max(width, 1);
  const safeHeight = Math.max(height, 1);
  const scale = Math.min(maxWidth / safeWidth, maxHeight / safeHeight);
  return { width: safeWidth * scale, height: safeHeight * scale };
}

export function resolveReportTheme(branding: VenueBranding): ReportTheme {
  const venueName = branding.venueName.trim() || "Espaço";
  const slogan = branding.slogan?.trim() || null;
  const housePrimary = parseHex(branding.proposalPrimaryColor);
  const houseSecondary = parseHex(branding.proposalSecondaryColor);
  const houseText = parseHex(branding.proposalTextColor);
  const primaryColor = housePrimary ?? houseSecondary ?? EVENTHUB_REPORT_BRAND.primary;
  const secondaryColor = houseSecondary
    ?? (housePrimary ? mixHex(housePrimary, "#ffffff", 0.35) : EVENTHUB_REPORT_BRAND.secondary);
  const accentColor = housePrimary ?? houseSecondary ?? EVENTHUB_REPORT_BRAND.primary;
  const background = EVENTHUB_REPORT_BRAND.background;
  const textPrimary = EVENTHUB_REPORT_BRAND.text;
  const primaryLight = mixHex(primaryColor, "#ffffff", 0.82);
  const primaryDark = ensureContrast(mixHex(primaryColor, "#000000", 0.28), background, 4.5);
  const surface = mixHex(primaryColor, background, 0.92);
  const border = mixHex(primaryColor, SAFETY_NEUTRALS.border, 0.7);
  const chartPrimary = ensureContrast(primaryColor, background, 3);
  const titleColor = ensureContrast(primaryColor, background, 4.5);
  const onPrimary = getContrastColor(primaryColor, houseText);
  return {
    logo: null,
    venueName,
    slogan,
    primaryColor,
    secondaryColor,
    accentColor,
    primaryLight,
    primaryDark,
    textPrimary,
    textSecondary: SAFETY_NEUTRALS.muted,
    background,
    surface: contrastRatio(textPrimary, surface) >= 4.5 ? surface : SAFETY_NEUTRALS.surface,
    border: contrastRatio(border, background) >= 1.2 ? border : SAFETY_NEUTRALS.border,
    chartPalette: generateBrandPalette(primaryColor, secondaryColor),
    chartPrimary,
    titleColor,
    onPrimary,
    comparison: SAFETY_NEUTRALS.secondary,
    success: SEMANTIC_COLORS.success,
    warning: SEMANTIC_COLORS.warning,
    error: SEMANTIC_COLORS.error,
  };
}

function isLoadableLogoUrl(url: string) {
  if (url.startsWith("data:image/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function decodeDataUrl(url: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([a-zA-Z0-9+/=\s]+)$/.exec(url);
  if (!match) return null;
  const binary = atob(match[2].replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return { mime: match[1], bytes };
}

function pngSize(bytes: Uint8Array) {
  if (bytes.length < 24) return null;
  if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return null;
  const width = (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19];
  const height = (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23];
  if (width < 1 || height < 1) return null;
  return { width, height };
}

function jpegSize(bytes: Uint8Array) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    const size = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (marker >= 0xc0 && marker <= 0xc3) {
      const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      if (width < 1 || height < 1) return null;
      return { width, height };
    }
    offset += 2 + size;
  }
  return null;
}

function sizeFromDataUrl(url: string): ReportLogo | null {
  const decoded = decodeDataUrl(url);
  if (!decoded) return null;
  const size = decoded.mime.includes("png") ? pngSize(decoded.bytes) : jpegSize(decoded.bytes);
  if (!size) return null;
  return { dataUrl: url, width: size.width, height: size.height };
}

type CanvasLike = {
  width: number;
  height: number;
  getContext: (id: "2d") => CanvasRenderingContext2D | null;
  toDataURL?: (type?: string) => string;
};

function createCanvas(width: number, height: number): CanvasLike | null {
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height) as unknown as CanvasLike;
  }
  return null;
}

function loadHtmlImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    if (typeof Image === "undefined") {
      reject(new Error("imagem"));
      return;
    }
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("imagem"));
    image.src = url;
  });
}

async function defaultLoadLogo(url: string): Promise<ReportLogo | null> {
  const embedded = sizeFromDataUrl(url);
  if (embedded) return embedded;
  if (url.startsWith("data:image/")) return null;
  try {
    const image = await loadHtmlImage(url);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (width < 1 || height < 1) return null;
    const canvas = createCanvas(width, height);
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || typeof canvas.toDataURL !== "function") return null;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0);
    return { dataUrl: canvas.toDataURL("image/png"), width, height };
  } catch {
    return null;
  }
}

export async function loadReportLogo(url?: string | null, loader: LogoLoader = defaultLoadLogo) {
  const trimmed = url?.trim();
  if (!trimmed || !isLoadableLogoUrl(trimmed)) return null;
  try {
    return await loader(trimmed);
  } catch {
    return null;
  }
}

export async function resolveReportThemeWithLogo(branding: VenueBranding, loader?: LogoLoader) {
  const theme = resolveReportTheme(branding);
  const logo = await loadReportLogo(branding.logoUrl, loader);
  return { ...theme, logo };
}

export function brandingFromVenue(venue?: {
  name?: string | null;
  slogan?: string | null;
  logoUrl?: string | null;
  proposalPrimaryColor?: string | null;
  proposalSecondaryColor?: string | null;
  proposalTextColor?: string | null;
} | null, fallbackName = "Espaço"): VenueBranding {
  return {
    venueName: venue?.name?.trim() || fallbackName,
    slogan: venue?.slogan,
    logoUrl: venue?.logoUrl,
    proposalPrimaryColor: venue?.proposalPrimaryColor,
    proposalSecondaryColor: venue?.proposalSecondaryColor,
    proposalTextColor: venue?.proposalTextColor,
  };
}

const BRAND_SERIES = new Set(["#6d5ef5", "#7c3aed"]);
const SUCCESS_SERIES = new Set(["#059669"]);
const ERROR_SERIES = new Set(["#e94f4a", "#dc2626"]);
const WARNING_SERIES = new Set(["#d97706"]);
const NEUTRAL_SERIES = new Set(["#94a3b8", "#64748b", "#cbd5e1"]);

export function themeSeriesColor(color: string, theme: ReportTheme, paletteIndex = 0) {
  const hex = parseHex(color);
  if (!hex) return theme.chartPalette[paletteIndex % theme.chartPalette.length];
  if (BRAND_SERIES.has(hex)) return hex;
  if (SUCCESS_SERIES.has(hex)) return theme.success;
  if (ERROR_SERIES.has(hex)) return theme.error;
  if (WARNING_SERIES.has(hex)) return theme.warning;
  if (NEUTRAL_SERIES.has(hex)) return theme.comparison;
  return color;
}
