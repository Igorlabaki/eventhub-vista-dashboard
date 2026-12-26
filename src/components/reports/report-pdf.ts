import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { renderPdfChart, type PdfChart } from "./report-pdf-charts";
import type { ReportExportOrigin } from "./report-export";
import { reportExportFileName } from "./report-export";
import {
  fitLogoInBox,
  hexToRgb,
  luminance,
  resolveReportTheme,
  type ReportTheme,
} from "./report-theme";

export type PdfKpi = { label: string; value: string; delta?: string | null };
export type PdfTable = { head: string[]; rows: string[][] };
export type PdfBlock = {
  title: string;
  subtitle?: string;
  kpis?: PdfKpi[];
  chart?: PdfChart;
  table?: PdfTable;
  notes?: string[];
  empty?: string;
};
export type PdfSection = { title: string; blocks: PdfBlock[] };
export type ReportPdfOutline = {
  origin: ReportExportOrigin;
  venueName: string;
  period: string;
  year: string;
  month: number | null;
  sectionLabels: string[];
  generatedAt: string;
  sections: PdfSection[];
};

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 16;
const CONTENT_W = PAGE_W - MARGIN * 2;
const PAGE_BOTTOM = 276;
const INNER_TOP = 30;
const TABLE_TOP = 32;

type PageChrome = {
  painted: Set<number>;
  sectionTitle: string;
};

function lastTableY(doc: jsPDF) {
  return (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? INNER_TOP;
}

function imageFormat(dataUrl: string) {
  return dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg") ? "JPEG" : "PNG";
}

function currentPage(doc: jsPDF) {
  return doc.getCurrentPageInfo().pageNumber;
}

function chartHeight(chart: PdfChart) {
  if (chart.kind === "heatmap") return 92;
  if (chart.kind === "hbars") return Math.min(118, Math.max(42, 18 + chart.items.length * 8));
  return 74;
}

function drawLogo(
  doc: jsPDF,
  theme: ReportTheme,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  plate: boolean,
) {
  if (!theme.logo) return null;
  try {
    const box = fitLogoInBox(theme.logo.width, theme.logo.height, maxWidth, maxHeight);
    if (plate) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(x - 2, y - 2, box.width + 4, box.height + 4, 1.4, 1.4, "F");
    }
    doc.addImage(theme.logo.dataUrl, imageFormat(theme.logo.dataUrl), x, y, box.width, box.height);
    return box;
  } catch {
    return null;
  }
}

function paintInnerPage(doc: jsPDF, theme: ReportTheme, chrome: PageChrome) {
  const page = currentPage(doc);
  if (chrome.painted.has(page)) return;
  chrome.painted.add(page);
  const paper = hexToRgb(theme.background);
  const primary = hexToRgb(theme.primaryColor);
  const title = hexToRgb(theme.titleColor);
  const muted = hexToRgb(theme.textSecondary);
  doc.setFillColor(...paper);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");
  doc.setFillColor(...primary);
  doc.rect(0, 0, PAGE_W, 3.4, "F");
  let textX = MARGIN;
  const logo = drawLogo(doc, theme, MARGIN, 7.2, 18, 10, true);
  if (logo) textX = MARGIN + logo.width + 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...title);
  doc.text(theme.venueName, textX, 12.4);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text(chrome.sectionTitle, textX, 17.6);
}

function startInnerPage(doc: jsPDF, theme: ReportTheme, chrome: PageChrome, sectionTitle: string) {
  chrome.sectionTitle = sectionTitle;
  doc.addPage();
  paintInnerPage(doc, theme, chrome);
  return INNER_TOP;
}

function ensureInnerSpace(doc: jsPDF, y: number, needed: number, theme: ReportTheme, chrome: PageChrome) {
  if (y + needed <= PAGE_BOTTOM) return y;
  return startInnerPage(doc, theme, chrome, chrome.sectionTitle);
}

function drawFooter(doc: jsPDF, period: string, theme: ReportTheme) {
  const pages = doc.getNumberOfPages();
  const muted = hexToRgb(theme.textSecondary);
  const line = hexToRgb(theme.border);
  const onPrimary = hexToRgb(theme.onPrimary);
  const coverLine = hexToRgb(theme.onPrimary);
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    const cover = page === 1;
    doc.setDrawColor(...(cover ? coverLine : line));
    doc.setLineWidth(0.3);
    doc.line(MARGIN, 284, PAGE_W - MARGIN, 284);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...(cover ? onPrimary : muted));
    doc.text(`${period} · página ${page} de ${pages}`, MARGIN, 290);
    doc.text("Gerado por EventHub", PAGE_W - MARGIN, 290, { align: "right" });
  }
}

function drawCover(doc: jsPDF, outline: ReportPdfOutline, theme: ReportTheme) {
  const primary = hexToRgb(theme.primaryColor);
  const onPrimary = hexToRgb(theme.onPrimary);
  const secondary = hexToRgb(theme.secondaryColor);
  doc.setFillColor(...primary);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");
  doc.setFillColor(...secondary);
  doc.rect(0, 0, 4.2, PAGE_H, "F");

  doc.setTextColor(...onPrimary);
  const darkCover = luminance(theme.primaryColor) < 0.45;
  let y = 42;
  const logo = drawLogo(doc, theme, 18, y, 72, 34, darkCover);
  if (logo) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(theme.venueName.toUpperCase(), 18, 24);
    y += logo.height + 16;
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(28);
    const name = doc.splitTextToSize(theme.venueName, 170);
    doc.text(name, 18, 48);
    y = 48 + name.length * 12 + 8;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(32);
  doc.setTextColor(...onPrimary);
  doc.text("Relatórios", 18, y);
  y += 14;
  doc.setFontSize(20);
  const period = doc.splitTextToSize(outline.period, 170);
  doc.text(period, 18, y);
  y += period.length * 10 + 4;

  if (theme.slogan) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    const slogan = doc.splitTextToSize(theme.slogan, 170);
    doc.text(slogan, 18, y);
    y += slogan.length * 7 + 6;
  }

  doc.setDrawColor(...onPrimary);
  doc.setLineWidth(0.4);
  doc.line(18, y, 192, y);
  y += 12;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  const meta = [
    `Origem: ${outline.origin === "vendedor" ? "Vendedor" : "Espaço"}`,
    `Seções: ${outline.sectionLabels.join(", ")}`,
  ];
  meta.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, 170);
    doc.text(wrapped, 18, y);
    y += wrapped.length * 7;
  });

  doc.setFontSize(10);
  doc.text(`Gerado em: ${outline.generatedAt}`, 18, 268);
}

function drawKpis(doc: jsPDF, kpis: PdfKpi[], startY: number, theme: ReportTheme, chrome: PageChrome) {
  const cols = kpis.length <= 1 ? 1 : kpis.length === 2 ? 2 : kpis.length === 3 ? 3 : 4;
  const gap = 3.2;
  const cardW = (CONTENT_W - gap * (cols - 1)) / cols;
  const cardH = 32;
  const rows = Math.ceil(kpis.length / cols);
  const y = ensureInnerSpace(doc, startY, rows * (cardH + gap), theme, chrome);
  const fill = hexToRgb(theme.primaryLight);
  const labelColor = hexToRgb(theme.textSecondary);
  const valueColor = hexToRgb(theme.titleColor);
  const textColor = hexToRgb(theme.textPrimary);
  kpis.forEach((kpi, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = MARGIN + col * (cardW + gap);
    const cardY = y + row * (cardH + gap);
    doc.setFillColor(...fill);
    doc.roundedRect(x, cardY, cardW, cardH, 1.6, 1.6, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...labelColor);
    const label = doc.splitTextToSize(kpi.label, cardW - 6);
    doc.text(label[0] ?? kpi.label, x + 3, cardY + 7);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...valueColor);
    const value = doc.splitTextToSize(kpi.value, cardW - 6);
    doc.text(value[0] ?? kpi.value, x + 3, cardY + 16.5);
    if (kpi.delta) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...textColor);
      const delta = doc.splitTextToSize(kpi.delta, cardW - 6);
      doc.text(delta.slice(0, 2), x + 3, cardY + 23.5);
    }
  });
  return y + rows * (cardH + gap) + 3;
}

function tableOptions(doc: jsPDF, theme: ReportTheme, chrome: PageChrome, startY: number, rowCount: number) {
  const primary = hexToRgb(theme.primaryColor);
  const onPrimary = hexToRgb(theme.onPrimary);
  return {
    startY,
    styles: {
      fontSize: 9,
      cellPadding: 2.2,
      textColor: hexToRgb(theme.textPrimary),
      lineColor: hexToRgb(theme.border),
      lineWidth: 0.1,
    },
    headStyles: { fillColor: primary, textColor: onPrimary, fontStyle: "bold" as const },
    alternateRowStyles: { fillColor: hexToRgb(theme.surface) },
    margin: { left: MARGIN, right: MARGIN, top: TABLE_TOP, bottom: 20 },
    pageBreak: rowCount <= 16 ? "avoid" as const : "auto" as const,
    willDrawPage: (data: { pageNumber: number }) => {
      if (data.pageNumber > 1 || !chrome.painted.has(currentPage(doc))) {
        paintInnerPage(doc, theme, chrome);
      }
    },
  };
}

async function drawBlock(doc: jsPDF, block: PdfBlock, startY: number, theme: ReportTheme, chrome: PageChrome) {
  const chartH = block.chart ? chartHeight(block.chart) : 0;
  const startNeed = 16 + (block.subtitle ? 8 : 0) + (block.kpis?.length ? 36 : 0) + (block.chart ? chartH + 4 : block.table ? 24 : 0);
  let y = ensureInnerSpace(doc, startY, startNeed, theme, chrome);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...hexToRgb(theme.titleColor));
  doc.text(block.title, MARGIN, y);
  y += 6;
  if (block.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...hexToRgb(theme.textSecondary));
    const subtitle = doc.splitTextToSize(block.subtitle, CONTENT_W);
    doc.text(subtitle, MARGIN, y);
    y += subtitle.length * 5;
  }
  if (block.empty) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...hexToRgb(theme.textSecondary));
    doc.text(block.empty, MARGIN, y + 4);
    return y + 12;
  }
  if (block.kpis?.length) {
    y = drawKpis(doc, block.kpis, y, theme, chrome);
  }
  if (block.chart) {
    const image = await renderPdfChart(block.chart, theme);
    if (image) {
      y = ensureInnerSpace(doc, y, chartH + 4, theme, chrome);
      doc.addImage(image, "PNG", MARGIN, y, CONTENT_W, chartH);
      y += chartH + 6;
    }
  }
  if (block.table) {
    autoTable(doc, {
      ...tableOptions(doc, theme, chrome, y, block.table.rows.length),
      head: [block.table.head],
      body: block.table.rows,
    });
    y = lastTableY(doc) + 8;
    chrome.painted.add(currentPage(doc));
  }
  if (block.notes?.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...hexToRgb(theme.textSecondary));
    block.notes.forEach((note) => {
      y = ensureInnerSpace(doc, y, 8, theme, chrome);
      const wrapped = doc.splitTextToSize(note, CONTENT_W);
      doc.text(wrapped, MARGIN, y);
      y += wrapped.length * 5;
    });
  }
  return y + 5;
}

export async function renderReportPdf(outline: ReportPdfOutline, theme?: ReportTheme) {
  const resolved = theme ?? resolveReportTheme({ venueName: outline.venueName });
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const chrome: PageChrome = { painted: new Set([1]), sectionTitle: "" };
  drawCover(doc, outline, resolved);
  for (const section of outline.sections) {
    let y = startInnerPage(doc, resolved, chrome, section.title);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(...hexToRgb(resolved.titleColor));
    doc.text(section.title, MARGIN, y);
    y += 10;
    for (const block of section.blocks) {
      y = await drawBlock(doc, block, y, resolved, chrome);
    }
  }
  drawFooter(doc, outline.period, resolved);
  return {
    blob: doc.output("blob"),
    fileName: reportExportFileName(outline.origin, outline.venueName, outline.year, outline.month),
    outline,
    theme: resolved,
  };
}

export function outlineText(outline: ReportPdfOutline) {
  return [
    outline.venueName,
    outline.period,
    outline.sectionLabels.join(", "),
    outline.generatedAt,
    ...outline.sections.flatMap((section) => [
      section.title,
      ...section.blocks.flatMap((block) => [
        block.title,
        block.subtitle ?? "",
        block.empty ?? "",
        ...(block.kpis ?? []).flatMap((kpi) => [kpi.label, kpi.value, kpi.delta ?? ""]),
        ...(block.table?.head ?? []),
        ...(block.table?.rows.flat() ?? []),
        ...(block.notes ?? []),
      ]),
    ]),
  ].join("\n");
}
