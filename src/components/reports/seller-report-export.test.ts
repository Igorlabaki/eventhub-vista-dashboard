import { describe, expect, it, vi } from "vitest";
import { outlineText, renderReportPdf } from "./report-pdf";
import { reportExportFileName } from "./report-export";
import { buildSellerReportOutline, collectSellerReportExport } from "./seller-report-export";
import type { SellerTabReport } from "@/lib/seller-report-tabs";

const access = { mode: "legacy" as const, session: "s", venueId: "v1" };
const period = { year: "2026", month: 3 };

function commissions(cursor: string | null, items: { rowKey: string; reference: string }[]): SellerTabReport {
  return {
    tab: "comissoes",
    venueName: "Casa Azul",
    activeSince: "2026-01-10",
    status: "ok",
    period: { year: "2026", month: 3, start: "2026-03-01", end: "2026-04-01" },
    data: {
      generatedCents: "15000",
      netReceivedCents: "8000",
      currentPendingCents: "7000",
      balanceAsOf: "2026-03-31",
      series: [{ date: "2026-03-01", generatedCents: "15000", netReceivedCents: "8000" }],
      categoryOptions: [],
      statement: {
        items: items.map((item) => ({
          ...item,
          date: "2026-03-12",
          category: "WEDDING",
          rowKey: item.rowKey,
          kind: "ACCRUAL" as const,
          status: "DUE" as const,
          amountCents: "5000",
          basisCents: "100000",
          rateBps: 500,
          endedDate: null,
          rateOrigin: "GENERAL" as const,
          eventLabel: "",
          publicRef: "",
        })),
        nextCursor: cursor,
      },
    },
  };
}

describe("exportacao dos relatorios do vendedor", () => {
  it("junta o extrato completo pelo cursor e nomeia o arquivo do vendedor", async () => {
    const loadTab = vi.fn(async (_access, _period, tab, cursor) => {
      if (tab !== "comissoes") throw new Error("aba");
      if (!cursor) return commissions("c2", [{ rowKey: "1", reference: "aaaaaaaa-1111" }]);
      return commissions(null, [{ rowKey: "2", reference: "bbbbbbbb-2222" }]);
    });
    const payload = await collectSellerReportExport({
      access, period, sections: ["comissoes"],
    }, { loadTab: loadTab as never });
    expect(payload.statements).toHaveLength(2);
    const outline = buildSellerReportOutline(payload, {
      year: "2026", month: 3, sections: ["comissoes"], generatedAt: "23/12/2026 00:10",
    });
    const text = outlineText(outline);
    expect(text).toContain("R$ 150,00");
    expect(text).toContain("aaaaaaaa");
    expect(text).toContain("bbbbbbbb");
    const file = await renderReportPdf(outline);
    expect(file.fileName).toBe(reportExportFileName("vendedor", "Casa Azul", "2026", 3));
    expect(file.fileName.startsWith("relatorios-vendedor-")).toBe(true);
    expect(payload.branding.venueName).toBe("Casa Azul");
  });

  it("usa so a marca da casa de cada exportacao", async () => {
    const branded = (venueName: string, color: string, logoUrl: string): SellerTabReport => ({
      ...commissions(null, [{ rowKey: "1", reference: "aaaaaaaa-1111" }]),
      venueName,
      logoUrl,
      slogan: venueName,
      proposalPrimaryColor: color,
      proposalSecondaryColor: null,
      proposalTextColor: "#ffffff",
    });
    const first = await collectSellerReportExport({
      access, period, sections: ["comissoes"],
    }, { loadTab: (async () => branded("Casa A", "#0f766e", "https://cdn.example/a.png")) as never });
    const second = await collectSellerReportExport({
      access: { ...access, venueId: "v2" }, period, sections: ["comissoes"],
    }, { loadTab: (async () => branded("Casa B", "#9f1239", "https://cdn.example/b.png")) as never });
    expect(first.branding).toMatchObject({
      venueName: "Casa A",
      logoUrl: "https://cdn.example/a.png",
      proposalPrimaryColor: "#0f766e",
    });
    expect(second.branding).toMatchObject({
      venueName: "Casa B",
      logoUrl: "https://cdn.example/b.png",
      proposalPrimaryColor: "#9f1239",
    });
    expect(first.branding.logoUrl).not.toBe(second.branding.logoUrl);
    const outline = buildSellerReportOutline(first, {
      year: "2026", month: 3, sections: ["comissoes"], generatedAt: "agora",
    });
    expect(outlineText(outline)).toContain("R$ 150,00");
  });

  it("registra ativacao indisponivel e aborta sessao negada", async () => {
    const unknown = await collectSellerReportExport({
      access, period, sections: ["orcamentos"],
    }, {
      loadTab: (async () => ({
        tab: "orcamentos",
        venueName: "Casa Azul",
        activeSince: null,
        status: "activation-unknown",
        period: { year: "2026", month: 3, start: null, end: "2026-04-01" },
        data: null,
      })) as never,
    });
    const text = outlineText(buildSellerReportOutline(unknown, {
      year: "2026", month: 3, sections: ["orcamentos"], generatedAt: "agora",
    }));
    expect(text).toContain("A data de início como vendedor neste espaço ainda precisa ser confirmada.");
    expect(text).not.toContain("Orçamentos indicados");

    await expect(collectSellerReportExport({
      access, period, sections: ["eventos"],
    }, { loadTab: (async () => "denied") as never })).rejects.toThrow("sessao");
  });
});
