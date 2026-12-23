import { hexToRgb, themeSeriesColor, type ReportTheme } from "./report-theme";

export type PdfChart =
  | {
      kind: "bars";
      labels: string[];
      series: { name: string; color: string; values: number[] }[];
    }
  | {
      kind: "combo";
      labels: string[];
      bars: { name: string; color: string; values: number[] };
      lines: { name: string; color: string; values: number[]; dashed?: boolean }[];
    }
  | {
      kind: "donut";
      slices: { name: string; value: number; color: string }[];
    }
  | {
      kind: "hbars";
      items: { name: string; value: number; color: string; caption: string }[];
    }
  | {
      kind: "heatmap";
      columns: string[];
      rows: { label: string; values: number[] }[];
    };

type CanvasLike = {
  width: number;
  height: number;
  getContext: (id: "2d") => CanvasRenderingContext2D | null;
  toDataURL?: (type?: string) => string;
  convertToBlob?: (options?: { type?: string }) => Promise<Blob>;
};

function createCanvas(width: number, height: number): CanvasLike | null {
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height);
  }
  return null;
}

async function canvasPng(canvas: CanvasLike): Promise<string | null> {
  if (typeof canvas.toDataURL === "function") return canvas.toDataURL("image/png");
  if (typeof canvas.convertToBlob === "function") {
    const blob = await canvas.convertToBlob({ type: "image/png" });
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return `data:image/png;base64,${btoa(binary)}`;
  }
  return null;
}

function maxValue(values: number[]) {
  return Math.max(1, ...values, 0);
}

function formatChartValue(value: number) {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

function drawValueLabel(
  ctx: CanvasRenderingContext2D,
  value: number,
  x: number,
  y: number,
  maxWidth: number,
) {
  if (value <= 0) return;
  const label = formatChartValue(value);
  ctx.font = "16px sans-serif";
  if (ctx.measureText(label).width > maxWidth) return;
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y);
  ctx.textAlign = "left";
}

function drawLegend(ctx: CanvasRenderingContext2D, items: { name: string; color: string }[], x: number, y: number) {
  let cursor = x;
  ctx.font = "22px sans-serif";
  items.forEach((item) => {
    ctx.fillStyle = item.color;
    ctx.fillRect(cursor, y - 14, 18, 18);
    ctx.fillStyle = "#334155";
    ctx.fillText(item.name, cursor + 24, y);
    cursor += ctx.measureText(item.name).width + 56;
  });
}

function drawBars(ctx: CanvasRenderingContext2D, chart: Extract<PdfChart, { kind: "bars" }>, width: number, height: number) {
  const pad = { top: 64, right: 24, bottom: 64, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = maxValue(chart.series.flatMap((serie) => serie.values));
  const groups = chart.labels.length || 1;
  const groupW = plotW / groups;
  const barW = Math.min(32, (groupW * 0.7) / Math.max(chart.series.length, 1));
  drawLegend(ctx, chart.series, pad.left, 32);
  chart.labels.forEach((label, index) => {
    const groupX = pad.left + index * groupW;
    chart.series.forEach((serie, serieIndex) => {
      const value = serie.values[index] || 0;
      const barH = (value / max) * plotH;
      const x = groupX + (groupW - barW * chart.series.length) / 2 + serieIndex * barW;
      ctx.fillStyle = serie.color;
      ctx.fillRect(x, pad.top + plotH - barH, barW - 4, barH);
      drawValueLabel(ctx, value, x + (barW - 4) / 2, pad.top + plotH - barH - 8, groupW * 0.9);
    });
    ctx.fillStyle = "#64748b";
    ctx.font = "18px sans-serif";
    ctx.fillText(label, groupX + 4, height - 28);
  });
}

function drawCombo(ctx: CanvasRenderingContext2D, chart: Extract<PdfChart, { kind: "combo" }>, width: number, height: number) {
  const pad = { top: 64, right: 24, bottom: 64, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = maxValue([...chart.bars.values, ...chart.lines.flatMap((line) => line.values)]);
  const groups = chart.labels.length || 1;
  const groupW = plotW / groups;
  drawLegend(ctx, [{ name: chart.bars.name, color: chart.bars.color }, ...chart.lines], pad.left, 32);
  chart.labels.forEach((label, index) => {
    const value = chart.bars.values[index] || 0;
    const barH = (value / max) * plotH;
    const x = pad.left + index * groupW + groupW * 0.25;
    const barW = groupW * 0.5;
    ctx.fillStyle = chart.bars.color;
    ctx.fillRect(x, pad.top + plotH - barH, barW, barH);
    drawValueLabel(ctx, value, x + barW / 2, pad.top + plotH - barH - 8, groupW * 0.9);
    ctx.fillStyle = "#64748b";
    ctx.font = "18px sans-serif";
    ctx.fillText(label, pad.left + index * groupW + 4, height - 28);
  });
  chart.lines.forEach((line) => {
    ctx.strokeStyle = line.color;
    ctx.lineWidth = 3;
    ctx.setLineDash(line.dashed ? [10, 8] : []);
    ctx.beginPath();
    line.values.forEach((value, index) => {
      const x = pad.left + index * groupW + groupW / 2;
      const y = pad.top + plotH - (value / max) * plotH;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

function drawDonut(
  ctx: CanvasRenderingContext2D,
  chart: Extract<PdfChart, { kind: "donut" }>,
  width: number,
  height: number,
  paper: string,
) {
  const total = chart.slices.reduce((sum, slice) => sum + slice.value, 0);
  const cx = width * 0.32;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.32;
  let angle = -Math.PI / 2;
  chart.slices.forEach((slice) => {
    const next = angle + (total > 0 ? (slice.value / total) * Math.PI * 2 : 0);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.fillStyle = slice.color;
    ctx.arc(cx, cy, radius, angle, next);
    ctx.closePath();
    ctx.fill();
    angle = next;
  });
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.font = "28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(total), cx, cy + 8);
  ctx.textAlign = "left";
  chart.slices.forEach((slice, index) => {
    const y = 48 + index * 36;
    ctx.fillStyle = slice.color;
    ctx.fillRect(width * 0.62, y - 14, 18, 18);
    ctx.fillStyle = "#334155";
    ctx.font = "20px sans-serif";
    ctx.fillText(`${slice.name} · ${slice.value}`, width * 0.62 + 28, y);
  });
}

function drawHBars(ctx: CanvasRenderingContext2D, chart: Extract<PdfChart, { kind: "hbars" }>, width: number, height: number) {
  const max = maxValue(chart.items.map((item) => item.value));
  chart.items.forEach((item, index) => {
    const y = 36 + index * 48;
    ctx.fillStyle = "#475569";
    ctx.font = "20px sans-serif";
    ctx.fillText(item.name, 24, y + 18);
    ctx.fillStyle = "#e7e2d8";
    ctx.fillRect(220, y, width - 360, 24);
    ctx.fillStyle = item.color;
    ctx.fillRect(220, y, ((width - 360) * item.value) / max, 24);
    ctx.fillStyle = "#0f172a";
    ctx.fillText(item.caption, width - 128, y + 18);
  });
}

function drawHeatmap(
  ctx: CanvasRenderingContext2D,
  chart: Extract<PdfChart, { kind: "heatmap" }>,
  width: number,
  height: number,
  fill: [number, number, number],
) {
  const max = maxValue(chart.rows.flatMap((row) => row.values));
  const left = 80;
  const top = 48;
  const cellW = (width - left - 24) / Math.max(chart.columns.length, 1);
  const cellH = (height - top - 24) / Math.max(chart.rows.length, 1);
  ctx.font = "16px sans-serif";
  chart.columns.forEach((column, index) => {
    ctx.fillStyle = "#64748b";
    ctx.fillText(column, left + index * cellW + 4, 28);
  });
  chart.rows.forEach((row, rowIndex) => {
    ctx.fillStyle = "#475569";
    ctx.fillText(row.label, 16, top + rowIndex * cellH + cellH * 0.65);
    row.values.forEach((value, columnIndex) => {
      const intensity = value <= 0 ? 0 : 0.15 + 0.85 * (value / max);
      ctx.fillStyle = value <= 0 ? "#ece8df" : `rgba(${fill[0]}, ${fill[1]}, ${fill[2]}, ${intensity.toFixed(3)})`;
      ctx.fillRect(left + columnIndex * cellW + 2, top + rowIndex * cellH + 2, cellW - 4, cellH - 4);
    });
  });
}

function applyTheme(chart: PdfChart, theme?: ReportTheme): PdfChart {
  if (!theme) return chart;
  if (chart.kind === "bars") {
    return {
      ...chart,
      series: chart.series.map((serie, index) => ({ ...serie, color: themeSeriesColor(serie.color, theme, index) })),
    };
  }
  if (chart.kind === "combo") {
    return {
      ...chart,
      bars: { ...chart.bars, color: themeSeriesColor(chart.bars.color, theme, 0) },
      lines: chart.lines.map((line, index) => ({ ...line, color: themeSeriesColor(line.color, theme, index + 1) })),
    };
  }
  if (chart.kind === "donut") {
    return {
      ...chart,
      slices: chart.slices.map((slice, index) => ({ ...slice, color: themeSeriesColor(slice.color, theme, index) })),
    };
  }
  if (chart.kind === "hbars") {
    return {
      ...chart,
      items: chart.items.map((item, index) => ({ ...item, color: themeSeriesColor(item.color, theme, index) })),
    };
  }
  return chart;
}

export async function renderPdfChart(chart: PdfChart, theme?: ReportTheme): Promise<string | null> {
  const width = 1400;
  const painted = applyTheme(chart, theme);
  const height = painted.kind === "hbars" ? Math.max(280, 48 + painted.items.length * 48) : painted.kind === "heatmap" ? 560 : 640;
  const canvas = createCanvas(width, height);
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return null;
  const paper = theme?.background ?? "#f6f4ef";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  if (painted.kind === "bars") drawBars(ctx, painted, width, height);
  if (painted.kind === "combo") drawCombo(ctx, painted, width, height);
  if (painted.kind === "donut") drawDonut(ctx, painted, width, height, paper);
  if (painted.kind === "hbars") drawHBars(ctx, painted, width, height);
  if (painted.kind === "heatmap") {
    drawHeatmap(ctx, painted, width, height, hexToRgb(theme?.chartPrimary ?? "#6366f1"));
  }
  return canvasPng(canvas);
}
