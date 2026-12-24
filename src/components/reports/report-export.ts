import { reportSpanLabel } from "./report-blocks";

export type VenueExportSection = "financeiro" | "orcamento" | "evento" | "analise-comercial" | "equipe";
export type SellerExportSection = "orcamentos" | "eventos" | "comissoes";
export type ReportExportOrigin = "espaco" | "vendedor";

export const VENUE_EXPORT_SECTIONS: { value: VenueExportSection; label: string }[] = [
  { value: "financeiro", label: "Financeiro" },
  { value: "orcamento", label: "Orçamento" },
  { value: "evento", label: "Evento" },
  { value: "analise-comercial", label: "Análise comercial" },
  { value: "equipe", label: "Equipe" },
];

export const SELLER_EXPORT_SECTIONS: { value: SellerExportSection; label: string }[] = [
  { value: "orcamentos", label: "Orçamentos" },
  { value: "eventos", label: "Eventos" },
  { value: "comissoes", label: "Comissões" },
];

export function venueExportSections(canSeeTeam: boolean) {
  return canSeeTeam ? VENUE_EXPORT_SECTIONS : VENUE_EXPORT_SECTIONS.filter((section) => section.value !== "equipe");
}

export function sellerExportSections() {
  return SELLER_EXPORT_SECTIONS;
}

export function exportPeriodLabel(year: string, month: number | null) {
  return month === null ? `Anual de ${year}` : reportSpanLabel(Number(year), month);
}

export function slugVenueName(name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "espaco";
}

export function reportExportFileName(
  origin: ReportExportOrigin,
  venueName: string,
  year: string,
  month: number | null,
) {
  const period = month === null ? `${year}-anual` : `${year}-${String(month).padStart(2, "0")}`;
  const prefix = origin === "vendedor" ? "relatorios-vendedor" : "relatorios";
  return `${prefix}-${slugVenueName(venueName)}-${period}.pdf`;
}

export function downloadPdfBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export const EXPORT_ERROR_MESSAGE = "Não foi possível gerar o PDF. Tente de novo.";
