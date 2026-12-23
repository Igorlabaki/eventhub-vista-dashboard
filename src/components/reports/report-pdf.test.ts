import { describe, expect, it } from "vitest";
import { outlineText, renderReportPdf, type ReportPdfOutline } from "./report-pdf";
import { resolveReportTheme, resolveReportThemeWithLogo, SEMANTIC_COLORS, themeSeriesColor } from "./report-theme";
import { CORRUPT_PNG, TRANSPARENT_PNG } from "./report-logo-fixtures";

const outline: ReportPdfOutline = {
  origin: "espaco",
  venueName: "Casa Azul",
  period: "Março de 2026",
  year: "2026",
  month: 3,
  sectionLabels: ["Financeiro"],
  generatedAt: "23/12/2026 00:10",
  sections: [{
    title: "Financeiro",
    blocks: [{
      title: "Indicadores financeiros",
      kpis: [
        { label: "Receita", value: "R$ 10.000,00" },
        { label: "Despesa", value: "R$ 2.000,00" },
      ],
      chart: {
        kind: "bars",
        labels: ["Mar"],
        series: [
          { name: "Receita", color: "#6d5ef5", values: [10000] },
          { name: "Despesa", color: "#E94F4A", values: [2000] },
        ],
      },
      table: { head: ["Mês", "Receita", "Despesa"], rows: [["Mar", "R$ 10.000,00", "R$ 2.000,00"]] },
    }],
  }],
};

async function pdfText(blob: Blob) {
  return Buffer.from(await blob.arrayBuffer()).toString("latin1");
}

describe("PDF tematico de relatorios", () => {
  it("aplica a marca da casa, o logo e o rodape sem mudar o outline", async () => {
    const theme = await resolveReportThemeWithLogo({
      venueName: "Casa Azul",
      slogan: "Festas com vista",
      logoUrl: TRANSPARENT_PNG,
      proposalPrimaryColor: "#0f766e",
      proposalSecondaryColor: "#f59e0b",
      proposalTextColor: "#ffffff",
    });
    const before = outlineText(outline);
    const file = await renderReportPdf(outline, theme);
    expect(outlineText(file.outline)).toBe(before);
    expect(file.theme.primaryColor).toBe("#0f766e");
    expect(file.theme.logo?.dataUrl).toBe(TRANSPARENT_PNG);
    expect(file.theme.slogan).toBe("Festas com vista");
    const text = await pdfText(file.blob);
    expect(text).toContain("Gerado por EventHub");
    expect(text).toContain("Casa Azul");
    expect(file.blob.size).toBeGreaterThan(500);
  });

  it("usa o nome comercial quando nao ha logo e mantem despesa vermelha com primaria vermelha", async () => {
    const theme = resolveReportTheme({
      venueName: "Casa Vermelha",
      proposalPrimaryColor: "#dc2626",
    });
    const file = await renderReportPdf({ ...outline, venueName: "Casa Vermelha" }, theme);
    expect(file.theme.logo).toBeNull();
    expect(file.theme.primaryColor).toBe("#dc2626");
    expect(themeSeriesColor("#E94F4A", file.theme)).toBe(SEMANTIC_COLORS.error);
    expect(themeSeriesColor("#6d5ef5", file.theme)).toBe("#6d5ef5");
    expect(themeSeriesColor("#059669", file.theme)).toBe(SEMANTIC_COLORS.success);
    const text = await pdfText(file.blob);
    expect(text).toContain("Casa Vermelha");
    expect(text).toContain("Gerado por EventHub");
    expect(outlineText(file.outline)).toContain("R$ 2.000,00");
  });

  it("segue com o nome da casa quando o logo nao pode ser desenhado", async () => {
    const theme = await resolveReportThemeWithLogo({
      venueName: "Casa Corrompida",
      logoUrl: CORRUPT_PNG,
      proposalPrimaryColor: "#0f766e",
    });
    const file = await renderReportPdf({ ...outline, venueName: "Casa Corrompida" }, theme);
    expect(file.blob.size).toBeGreaterThan(500);
    expect(await pdfText(file.blob)).toContain("Casa Corrompida");
    expect(outlineText(file.outline)).toContain("R$ 10.000,00");
  });
});
