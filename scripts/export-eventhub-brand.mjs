/**
 * Exporta a marca aprovada em AuthBrand.
 * Cores: Event #111827, Hub #4338ca, degradê #6366f1 → #4338ca.
 * Nome em contornos de Inter Bold, tracking -0.045em.
 *
 * Dependências (não entram no app): opentype.js, @resvg/resvg-js, sharp, pdfkit.
 * Exemplo: NODE_PATH=$TEMP/eventhub-brand-tools/node_modules node scripts/export-eventhub-brand.mjs
 */
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const opentype = require("opentype.js");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");
const PDFDocument = require("pdfkit");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const brandDir = path.join(root, "public", "brand");
const publicDir = path.join(root, "public");
const fontDir = path.join(os.tmpdir(), "eventhub-brand-fonts");

const CALENDAR = [
  "M8 2v4",
  "M16 2v4",
  "M21 14V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8",
  "M3 10h18",
  "m16 20 2 2 4-4",
];

const SYMBOL = 48;
const GAP = 12;
const WORD_SIZE = 32;
const TRACKING = -0.045;

function calendarGroup(stroke, width) {
  const paths = CALENDAR.map((d) => `<path d="${d}"/>`).join("");
  return `<g fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" transform="translate(12 12)">${paths}</g>`;
}

function symbolMarkup(mode) {
  if (mode === "white") {
    return `<rect x="1.2" y="1.2" width="45.6" height="45.6" rx="13" fill="none" stroke="#ffffff" stroke-width="2.2"/>${calendarGroup("#ffffff", 1.8)}`;
  }
  return `<defs><linearGradient id="eh" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/></linearGradient></defs><rect width="48" height="48" rx="14" fill="url(#eh)"/><rect x="0.5" y="0.5" width="47" height="47" rx="13.5" fill="none" stroke="#ffffff" stroke-opacity="0.2"/>${calendarGroup("#ffffff", 1.8)}`;
}

function faviconMarkup() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="ehf" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#ehf)"/>${calendarGroup("#ffffff", 2.4).replace("translate(12 12)", "translate(4 4)")}</svg>`;
}

function svgWrap(inner, width, height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none">${inner}</svg>`;
}

async function loadFont(file) {
  const buffer = await readFile(file);
  const bytes = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  return opentype.parse(bytes);
}

async function ensureFont(file, url) {
  await mkdir(fontDir, { recursive: true });
  const target = path.join(fontDir, file);
  try {
    await loadFont(target);
    return target;
  } catch {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Fonte indisponível: ${url}`);
    await writeFile(target, Buffer.from(await response.arrayBuffer()));
    return target;
  }
}

function textOutlines(font, text, x, baseline, fontSize) {
  const tracking = TRACKING * fontSize;
  let cursor = x;
  const commands = [];
  for (const char of text) {
    const glyph = font.charToGlyph(char);
    commands.push(glyph.getPath(cursor, baseline, fontSize).toPathData(2));
    cursor += (glyph.advanceWidth * fontSize) / font.unitsPerEm + tracking;
  }
  return { d: commands.filter(Boolean).join(" "), width: cursor - x - tracking };
}

function baselineFor(font, fontSize, box) {
  const cap = font.tables.os2?.sCapHeight || font.ascender * 0.7;
  const capPx = (cap / font.unitsPerEm) * fontSize;
  return (box + capPx) / 2;
}

function raster(svg, width) {
  return new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
}

function ico(pngs) {
  const count = pngs.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  let offset = 6 + 16 * count;
  const entries = [];
  for (const { size, png } of pngs) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...pngs.map((item) => item.png)]);
}

async function assertReadableFavicon(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let light = 0;
  let tile = 0;
  let clear = 0;
  const pixels = info.width * info.height;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (a < 16) clear += 1;
    else if (r > 210 && g > 210 && b > 210) light += 1;
    else if (b > 90 && b >= r) tile += 1;
  }
  if (light < pixels * 0.04 || tile < pixels * 0.25 || clear < 4) {
    throw new Error(`Favicon 16px ilegível (claros=${light}, tile=${tile}, vazios=${clear}, total=${pixels}).`);
  }
}

function pdfFromLogo(logo, file) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [logo.width + 24, SYMBOL + 24], margin: 0 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.translate(12, 12);
    const gradient = doc.linearGradient(0, 0, SYMBOL, SYMBOL);
    gradient.stop(0, "#6366f1").stop(1, "#4338ca");
    doc.roundedRect(0, 0, SYMBOL, SYMBOL, 14).fill(gradient);
    doc.save();
    doc.translate(12, 12);
    doc.lineWidth(1.8).lineCap("round").lineJoin("round").strokeColor("#ffffff");
    for (const d of CALENDAR) doc.path(d).stroke();
    doc.restore();
    doc.fillColor("#111827").path(logo.event).fill();
    doc.fillColor("#4338ca").path(logo.hub).fill();
    doc.end();
    void file;
  });
}

async function main() {
  const fontFile = await ensureFont(
    "Inter-Variable.ttf",
    "https://github.com/google/fonts/raw/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf",
  );
  const bold = await loadFont(fontFile);
  const medium = await loadFont(fontFile);
  bold.variation.set({ wght: 700, opsz: 32 });
  medium.variation.set({ wght: 500, opsz: 32 });
  const baseline = baselineFor(bold, WORD_SIZE, SYMBOL);
  const event = textOutlines(bold, "Event", SYMBOL + GAP, baseline, WORD_SIZE);
  const hub = textOutlines(bold, "Hub", SYMBOL + GAP + event.width, baseline, WORD_SIZE);
  const width = Math.ceil(SYMBOL + GAP + event.width + hub.width);
  const word = (fillEvent, fillHub) =>
    `<path d="${event.d}" fill="${fillEvent}"/><path d="${hub.d}" fill="${fillHub}"/>`;

  const symbol = svgWrap(symbolMarkup("color"), SYMBOL, SYMBOL);
  const symbolWhite = svgWrap(symbolMarkup("white"), SYMBOL, SYMBOL);
  const logo = svgWrap(`${symbolMarkup("color")}${word("#111827", "#4338ca")}`, width, SYMBOL);
  const logoWhite = svgWrap(`${symbolMarkup("white")}${word("#ffffff", "#ffffff")}`, width, SYMBOL);
  const favicon = faviconMarkup();

  const sloganSize = 42;
  const slogan = "Seu hub central para gestão de eventos";
  const sloganBaseline = baselineFor(medium, sloganSize, sloganSize);
  const sloganPath = textOutlines(medium, slogan, 0, sloganBaseline, sloganSize);
  const logoScale = 2.6;
  const logoPixelWidth = width * logoScale;
  const socialWidth = 1200;
  const socialHeight = 630;
  const logoX = (socialWidth - logoPixelWidth) / 2;
  const logoY = 210;
  const sloganX = (socialWidth - sloganPath.width) / 2;
  const social = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#f5f7ff"/><g transform="translate(${logoX} ${logoY}) scale(${logoScale})">${symbolMarkup("color")}${word("#111827", "#4338ca")}</g><g transform="translate(${sloganX} ${logoY + SYMBOL * logoScale + 36})" fill="#475569"><path d="${sloganPath.d}"/></g></svg>`;

  const maskPad = 86;
  const maskScale = (512 - maskPad * 2) / SYMBOL;
  const maskable = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#4338ca"/><g transform="translate(${maskPad} ${maskPad}) scale(${maskScale})">${symbolMarkup("color")}</g></svg>`;

  await mkdir(brandDir, { recursive: true });
  const files = {
    "eventhub-symbol.svg": symbol,
    "eventhub-logo.svg": logo,
    "eventhub-logo-white.svg": logoWhite,
    "favicon.svg": favicon,
  };
  await Promise.all(Object.entries(files).map(([name, body]) => writeFile(path.join(brandDir, name), body)));
  await writeFile(path.join(publicDir, "favicon.svg"), favicon);

  const symbolPng = raster(symbol, 1024);
  const logoPng = raster(logo, width * 8);
  const logoWhitePng = raster(logoWhite, width * 8);
  const orgPng = raster(symbol, 512);
  const icon192 = raster(symbol, 192);
  const apple = raster(symbol, 180);
  const favicon96 = raster(favicon, 96);
  const favicon16 = raster(favicon, 16);
  const favicon32 = raster(favicon, 32);
  const favicon48 = raster(favicon, 48);
  const socialPng = raster(social, 1200);
  const socialJpg = await sharp(socialPng).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer();
  const maskPng = raster(maskable, 512);
  const icoBuffer = ico([
    { size: 16, png: favicon16 },
    { size: 32, png: favicon32 },
    { size: 48, png: favicon48 },
  ]);
  await assertReadableFavicon(favicon16);

  const binaries = {
    "eventhub-symbol.png": symbolPng,
    "eventhub-logo.png": logoPng,
    "eventhub-logo-white.png": logoWhitePng,
    "eventhub-organization.png": orgPng,
    "eventhub-icon-192.png": icon192,
    "eventhub-icon-512.png": orgPng,
    "eventhub-icon-512-maskable.png": maskPng,
    "apple-touch-icon.png": apple,
    "favicon-96.png": favicon96,
    "eventhub-social.jpg": socialJpg,
    "eventhub-social-20261215.jpg": socialJpg,
    "favicon.ico": icoBuffer,
  };
  await Promise.all(Object.entries(binaries).map(([name, body]) => writeFile(path.join(brandDir, name), body)));
  await writeFile(path.join(publicDir, "favicon.ico"), icoBuffer);
  await writeFile(path.join(publicDir, "favicon-96.png"), favicon96);
  await writeFile(path.join(brandDir, "eventhub-logo.pdf"), await pdfFromLogo({ width, event: event.d, hub: hub.d }));

  const manifest = {
    origem: "src/components/AuthBrand.tsx — CalendarCheck2, Inter Bold, tracking -0.045em, Event #111827, Hub #4338ca, degradê #6366f1 a #4338ca.",
    slogan: "Seu hub central para gestão de eventos",
    favicon: "favicon.svg usa o mesmo símbolo com traço mais espesso para continuar legível a 16 px.",
    arquivos: {
      "eventhub-symbol.svg": "Ícone, menu recolhido e avatar",
      "eventhub-symbol.png": "Símbolo em PNG transparente, 1024 px",
      "eventhub-logo.svg": "Logo horizontal para fundo claro. O nome está em contornos.",
      "eventhub-logo.png": "Logo horizontal em PNG transparente",
      "eventhub-logo-white.svg": "Logo horizontal monocromático para fundo escuro",
      "eventhub-logo-white.png": "Logo branco em PNG transparente",
      "eventhub-logo.pdf": "Logo vetorial para impressão",
      "favicon.svg": "Favicon vetorial",
      "favicon.ico": "Favicon com 16, 32 e 48 px",
      "favicon-96.png": "Favicon de 96 px",
      "eventhub-social.jpg": "Capa institucional de 1200×630",
      "eventhub-social-20261215.jpg": "Mesma capa, nome versionado para a prévia",
      "eventhub-organization.png": "Logo quadrado de 512 px para Organization.logo",
      "apple-touch-icon.png": "Atalho iOS de 180 px, ainda não publicado no HTML",
      "eventhub-icon-192.png": "Ícone de 192 px para manifesto, ainda não publicado",
      "eventhub-icon-512.png": "Ícone de 512 px para manifesto, ainda não publicado",
      "eventhub-icon-512-maskable.png": "Variante maskable com margem de segurança",
    },
  };
  await writeFile(path.join(brandDir, "manifesto.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Marca exportada em ${brandDir} (${width}×${SYMBOL}).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
