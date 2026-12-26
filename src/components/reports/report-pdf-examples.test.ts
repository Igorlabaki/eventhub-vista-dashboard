import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createCanvas } from "../../../../art56_server_v3/node_modules/@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import { renderReportPdf, type ReportPdfOutline } from "./report-pdf";
import { resolveReportThemeWithLogo, type VenueBranding } from "./report-theme";
import { HORIZONTAL_PNG, TRANSPARENT_PNG, VERTICAL_PNG } from "./report-logo-fixtures";

const OUT = resolve(__dirname, process.env.REPORT_PDF_TEST_DIR || "../../../.tmp-report-pdfs");

class NapiOffscreenCanvas {
  private canvas;
  width: number;
  height: number;
  constructor(width: number, height: number) {
    this.canvas = createCanvas(width, height);
    this.width = width;
    this.height = height;
  }
  getContext(id: "2d") {
    return this.canvas.getContext(id);
  }
  toDataURL(type?: string) {
    return this.canvas.toDataURL((type as "image/png") ?? "image/png");
  }
}

function outline(origin: "espaco" | "vendedor", venueName: string): ReportPdfOutline {
  return {
    origin,
    venueName,
    period: "Março de 2026",
    year: "2026",
    month: 3,
    sectionLabels: origin === "vendedor" ? ["Orçamentos"] : ["Financeiro"],
    generatedAt: "23/12/2026 00:40",
    sections: [{
      title: origin === "vendedor" ? "Orçamentos" : "Financeiro",
      blocks: [{
        title: origin === "vendedor" ? "Indicadores de orçamento" : "Indicadores financeiros",
        kpis: origin === "vendedor"
          ? [
              { label: "Orçamentos indicados", value: "12", delta: "+20% vs. 2025" },
              { label: "Orçamentos aprovados", value: "4", delta: "+1 vs. 2025" },
              { label: "Convidados previstos", value: "180", delta: "+8% vs. 2025" },
              { label: "Comissão gerada", value: "R$ 1.200,00", delta: "+5% vs. 2025" },
            ]
          : [
              { label: "Receita", value: "R$ 10.000,00", delta: "+12% vs. 2025" },
              { label: "Despesa", value: "R$ 2.000,00", delta: "-4% vs. 2025" },
              { label: "Receita líquida", value: "R$ 8.000,00", delta: "+16% vs. 2025" },
              { label: "Margem", value: "80%", delta: "+3 p.p. vs. 2025" },
            ],
        chart: {
          kind: "bars",
          labels: ["Jan", "Fev", "Mar"],
          series: origin === "vendedor"
            ? [
                { name: "Indicados", color: "#6d5ef5", values: [8, 10, 12] },
                { name: "Aprovados", color: "#059669", values: [2, 3, 4] },
              ]
            : [
                { name: "Receita", color: "#6d5ef5", values: [8000, 9000, 10000] },
                { name: "Despesa", color: "#E94F4A", values: [1500, 1800, 2000] },
              ],
        },
        table: {
          head: origin === "vendedor" ? ["Indicador", "Valor"] : ["Mês", "Receita", "Despesa"],
          rows: origin === "vendedor"
            ? [["Indicados", "12"], ["Aprovados", "4"]]
            : [["Mar", "R$ 10.000,00", "R$ 2.000,00"]],
        },
      }],
    }],
  };
}

async function writeExample(name: string, branding: VenueBranding, origin: "espaco" | "vendedor" = "espaco") {
  const theme = await resolveReportThemeWithLogo(branding);
  const file = await renderReportPdf(outline(origin, branding.venueName), theme);
  const bytes = Buffer.from(await file.blob.arrayBuffer());
  writeFileSync(resolve(OUT, `${name}.pdf`), bytes);
  return { theme, bytes, file };
}

describe.skipIf(!process.env.GENERATE_REPORT_PDFS)("PDFs de exemplo da marca", () => {
  it("gera os cenários visuais obrigatórios", async () => {
    (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = NapiOffscreenCanvas;
    mkdirSync(OUT, { recursive: true });

    const complete = await writeExample("01-marca-completa", {
      venueName: "Casa Azul",
      slogan: "Festas com vista",
      logoUrl: HORIZONTAL_PNG,
      proposalPrimaryColor: "#0f766e",
      proposalSecondaryColor: "#f59e0b",
      proposalTextColor: "#ffffff",
    });
    const plain = await writeExample("02-sem-personalizacao", { venueName: "Espaço Jardim" });
    const logoOnly = await writeExample("03-so-logo", { venueName: "Casa Logo", logoUrl: TRANSPARENT_PNG });
    const primaryOnly = await writeExample("04-so-primaria", { venueName: "Casa Primaria", proposalPrimaryColor: "#1d4ed8" });
    const twoColors = await writeExample("05-primaria-secundaria", {
      venueName: "Casa Duas",
      proposalPrimaryColor: "#9f1239",
      proposalSecondaryColor: "#0ea5e9",
    });
    const light = await writeExample("06-cor-clara", { venueName: "Casa Clara", proposalPrimaryColor: "#fef08a", proposalTextColor: "#fef9c3" });
    const dark = await writeExample("07-cor-escura", { venueName: "Casa Escura", proposalPrimaryColor: "#111827", proposalTextColor: "#1f2937" });
    const low = await writeExample("08-baixo-contraste", { venueName: "Casa Baixa", proposalPrimaryColor: "#93c5fd", proposalTextColor: "#bfdbfe" });
    const horizontal = await writeExample("09-logo-horizontal", { venueName: "Casa Larga", logoUrl: HORIZONTAL_PNG, proposalPrimaryColor: "#0f766e" });
    const vertical = await writeExample("10-logo-vertical", { venueName: "Casa Alta", logoUrl: VERTICAL_PNG, proposalPrimaryColor: "#0f766e" });
    const transparent = await writeExample("11-logo-transparente", { venueName: "Casa Vidro", logoUrl: TRANSPARENT_PNG, proposalPrimaryColor: "#0f766e" });
    const broken = await writeExample("12-logo-quebrado", {
      venueName: "Casa Quebrada",
      logoUrl: "https://cdn.example/quebrado.png",
      proposalPrimaryColor: "#0f766e",
    });
    const invalid = await writeExample("13-hex-invalido", {
      venueName: "Casa Hex",
      logoUrl: TRANSPARENT_PNG,
      proposalPrimaryColor: "azul",
      proposalSecondaryColor: "#0ea5e9",
    });
    const houseA = await writeExample("14-casa-a", {
      venueName: "Casa A",
      logoUrl: HORIZONTAL_PNG,
      proposalPrimaryColor: "#0f766e",
    });
    const houseB = await writeExample("15-casa-b", {
      venueName: "Casa B",
      logoUrl: VERTICAL_PNG,
      proposalPrimaryColor: "#9f1239",
    });
    const seller = await writeExample("16-vendedor", {
      venueName: "Casa Azul",
      slogan: "Festas com vista",
      logoUrl: HORIZONTAL_PNG,
      proposalPrimaryColor: "#0f766e",
      proposalSecondaryColor: "#f59e0b",
      proposalTextColor: "#ffffff",
    }, "vendedor");
    const red = await writeExample("17-primaria-vermelha", {
      venueName: "Casa Vermelha",
      proposalPrimaryColor: "#dc2626",
      proposalTextColor: "#ffffff",
    });

    expect(complete.theme.logo).not.toBeNull();
    expect(plain.theme.primaryColor).toBe("#6366f1");
    expect(logoOnly.theme.primaryColor).toBe("#6366f1");
    expect(primaryOnly.theme.secondaryColor).not.toBe("#1d4ed8");
    expect(twoColors.theme.secondaryColor).toBe("#0ea5e9");
    expect(light.theme.onPrimary).not.toBe("#fef9c3");
    expect(dark.theme.onPrimary).toBe("#ffffff");
    expect(low.theme.onPrimary).not.toBe("#bfdbfe");
    expect(horizontal.theme.logo?.width).toBe(240);
    expect(vertical.theme.logo?.height).toBe(240);
    expect(transparent.theme.logo).not.toBeNull();
    expect(broken.theme.logo).toBeNull();
    expect(invalid.theme.primaryColor).toBe("#0ea5e9");
    expect(invalid.theme.logo).not.toBeNull();
    expect(houseA.theme.primaryColor).toBe("#0f766e");
    expect(houseB.theme.primaryColor).toBe("#9f1239");
    expect(seller.file.fileName.startsWith("relatorios-vendedor-")).toBe(true);
    expect(red.theme.error).toBe("#dc2626");
    expect(complete.bytes.toString("latin1")).toContain("Gerado por EventHub");
    expect(plain.bytes.length).toBeGreaterThan(500);
  }, 60000);
});
