import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  EVENTHUB_REPORT_BRAND,
  fitLogoInBox,
  generateBrandPalette,
  getContrastColor,
  loadReportLogo,
  parseHex,
  resolveReportTheme,
  resolveReportThemeWithLogo,
  SEMANTIC_COLORS,
  themeSeriesColor,
  type ReportLogo,
} from "./report-theme";
import { HORIZONTAL_PNG, TRANSPARENT_PNG, VERTICAL_PNG } from "./report-logo-fixtures";

describe("tema do PDF de relatorios", () => {
  it("usa a marca completa da casa", () => {
    const theme = resolveReportTheme({
      venueName: "Casa Azul",
      slogan: "Festas com vista",
      logoUrl: "https://cdn.example/logo.png",
      proposalPrimaryColor: "#0f766e",
      proposalSecondaryColor: "#f59e0b",
      proposalTextColor: "#ffffff",
    });
    expect(theme.venueName).toBe("Casa Azul");
    expect(theme.slogan).toBe("Festas com vista");
    expect(theme.primaryColor).toBe("#0f766e");
    expect(theme.secondaryColor).toBe("#f59e0b");
    expect(theme.accentColor).toBe("#0f766e");
    expect(theme.onPrimary).toBe("#ffffff");
    expect(theme.success).toBe(SEMANTIC_COLORS.success);
    expect(theme.error).toBe(SEMANTIC_COLORS.error);
    expect(theme.warning).toBe(SEMANTIC_COLORS.warning);
  });

  it("cai na paleta EventHub quando a casa nao tem personalizacao", () => {
    const theme = resolveReportTheme({ venueName: "Espaço Jardim" });
    expect(theme.primaryColor).toBe(EVENTHUB_REPORT_BRAND.primary);
    expect(theme.secondaryColor).toBe(EVENTHUB_REPORT_BRAND.secondary);
    expect(theme.accentColor).toBe(EVENTHUB_REPORT_BRAND.primary);
    expect(theme.logo).toBeNull();
    expect(theme.slogan).toBeNull();
  });

  it("mantem o logo e usa a paleta EventHub quando so ha logo", async () => {
    const theme = await resolveReportThemeWithLogo({
      venueName: "Casa Logo",
      logoUrl: TRANSPARENT_PNG,
    });
    expect(theme.logo?.dataUrl).toBe(TRANSPARENT_PNG);
    expect(theme.primaryColor).toBe(EVENTHUB_REPORT_BRAND.primary);
    expect(theme.secondaryColor).toBe(EVENTHUB_REPORT_BRAND.secondary);
  });

  it("deriva a secundaria quando so existe a primaria", () => {
    const theme = resolveReportTheme({
      venueName: "Casa Primaria",
      proposalPrimaryColor: "#1d4ed8",
    });
    expect(theme.primaryColor).toBe("#1d4ed8");
    expect(theme.accentColor).toBe("#1d4ed8");
    expect(theme.secondaryColor).not.toBe(EVENTHUB_REPORT_BRAND.secondary);
    expect(theme.secondaryColor).not.toBe("#1d4ed8");
  });

  it("usa primaria e secundaria da casa quando as duas existem", () => {
    const theme = resolveReportTheme({
      venueName: "Casa Duas",
      proposalPrimaryColor: "#9f1239",
      proposalSecondaryColor: "#0ea5e9",
    });
    expect(theme.primaryColor).toBe("#9f1239");
    expect(theme.secondaryColor).toBe("#0ea5e9");
    expect(theme.accentColor).toBe("#9f1239");
  });

  it("usa a secundaria como destaque quando so ela existe", () => {
    const theme = resolveReportTheme({
      venueName: "Casa Secundaria",
      proposalSecondaryColor: "#0f766e",
    });
    expect(theme.primaryColor).toBe("#0f766e");
    expect(theme.accentColor).toBe("#0f766e");
    expect(theme.secondaryColor).toBe("#0f766e");
  });

  it("escolhe texto contrastante em cor clara, escura e de baixo contraste", () => {
    const light = resolveReportTheme({ venueName: "Clara", proposalPrimaryColor: "#fef08a", proposalTextColor: "#fef9c3" });
    const dark = resolveReportTheme({ venueName: "Escura", proposalPrimaryColor: "#111827", proposalTextColor: "#1f2937" });
    const low = resolveReportTheme({ venueName: "Baixa", proposalPrimaryColor: "#93c5fd", proposalTextColor: "#bfdbfe" });
    expect(contrastRatio(light.onPrimary, light.primaryColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.onPrimary, dark.primaryColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(low.onPrimary, low.primaryColor)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(light.titleColor, light.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(low.titleColor, low.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(light.chartPrimary, light.background)).toBeGreaterThanOrEqual(3);
    expect(getContrastColor("#111827", "#1f2937")).toBe("#ffffff");
  });

  it("descarta hex invalido sem perder as outras propriedades", () => {
    const theme = resolveReportTheme({
      venueName: "Casa Hex",
      slogan: "  ",
      proposalPrimaryColor: "azul",
      proposalSecondaryColor: "#0ea5e9",
      proposalTextColor: "#12",
    });
    expect(parseHex("azul")).toBeUndefined();
    expect(theme.primaryColor).toBe("#0ea5e9");
    expect(theme.secondaryColor).toBe("#0ea5e9");
    expect(theme.accentColor).toBe("#0ea5e9");
    expect(theme.slogan).toBeNull();
    expect(contrastRatio(theme.onPrimary, theme.primaryColor)).toBeGreaterThanOrEqual(4.5);
  });

  it("mantem sucesso, alerta e erro independentes da primaria vermelha", () => {
    const theme = resolveReportTheme({
      venueName: "Casa Vermelha",
      proposalPrimaryColor: "#dc2626",
    });
    expect(theme.primaryColor).toBe("#dc2626");
    expect(theme.error).toBe(SEMANTIC_COLORS.error);
    expect(theme.success).toBe(SEMANTIC_COLORS.success);
    expect(theme.warning).toBe(SEMANTIC_COLORS.warning);
    expect(theme.chartPalette.length).toBeGreaterThan(1);
    expect(generateBrandPalette(theme.primaryColor, theme.secondaryColor)[0]).toBe(theme.chartPalette[0]);
  });

  it("mantem a serie colorida do grafico mesmo com primaria preta", () => {
    const theme = resolveReportTheme({
      venueName: "Casa Preta",
      proposalPrimaryColor: "#111827",
    });
    expect(theme.primaryColor).toBe("#111827");
    expect(theme.background).toBe("#f6f4ef");
    expect(themeSeriesColor("#6d5ef5", theme)).toBe("#6d5ef5");
    expect(themeSeriesColor("#E94F4A", theme)).toBe(SEMANTIC_COLORS.error);
  });

  it("carrega logo horizontal, vertical e transparente e degrada URL quebrada", async () => {
    const horizontal = await loadReportLogo(HORIZONTAL_PNG);
    const vertical = await loadReportLogo(VERTICAL_PNG);
    const transparent = await loadReportLogo(TRANSPARENT_PNG);
    expect(horizontal?.width).toBe(240);
    expect(horizontal?.height).toBe(80);
    expect(vertical?.width).toBe(80);
    expect(vertical?.height).toBe(240);
    expect(transparent?.dataUrl).toBe(TRANSPARENT_PNG);
    expect(fitLogoInBox(240, 80, 48, 28)).toEqual({ width: 48, height: 16 });
    expect(fitLogoInBox(80, 240, 48, 28)).toEqual({ width: 28 / 3, height: 28 });
    await expect(loadReportLogo("https://cdn.example/quebrado.png")).resolves.toBeNull();
    await expect(loadReportLogo("javascript:alert(1)")).resolves.toBeNull();
    await expect(loadReportLogo("https://cdn.example/logo.png", async () => {
      throw new Error("rede");
    })).resolves.toBeNull();
    const loaded = await loadReportLogo("https://cdn.example/logo.png", async (): Promise<ReportLogo> => ({
      dataUrl: TRANSPARENT_PNG,
      width: 64,
      height: 64,
    }));
    expect(loaded).toEqual({ dataUrl: TRANSPARENT_PNG, width: 64, height: 64 });
    const degraded = await resolveReportThemeWithLogo({
      venueName: "Casa Quebrada",
      logoUrl: "https://cdn.example/quebrado.png",
      proposalPrimaryColor: "#0f766e",
    });
    expect(degraded.logo).toBeNull();
    expect(degraded.venueName).toBe("Casa Quebrada");
    expect(degraded.primaryColor).toBe("#0f766e");
  });
});
