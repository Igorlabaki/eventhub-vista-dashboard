import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import { EventCategory, ProposalType, TrafficSource } from "@/types/proposal";
import type { OcrPage } from "./ocr-types";
import { recognizePrint } from "./recognize-print";
import { suggestPrintFields, type FieldSuggestion, type PrintSuggestions } from "./suggest-print-fields";
import { editedReviewPatch, reviewPrint } from "./review-print";
import { validatePrintImage } from "./validate-print-image";

const FIELDS = ["data", "inicio", "fim", "quantidade", "categoria", "whatsapp", "origem"] as const;
type FieldName = (typeof FIELDS)[number];
type Verdict = "acerto" | "omitido" | "incorreto";

type LayoutBlock = {
  role: "header" | "question" | "answer" | "stamp";
  lines: string[];
};

type ProofCase = {
  id: string;
  theme: "claro" | "escuro";
  blur: boolean;
  cropHeader: boolean;
  blocks: LayoutBlock[];
  expected: PrintSuggestions;
};

const HEADER: LayoutBlock = {
  role: "header",
  lines: ["Ana Souza", "+55 11 98888-0000"],
};

const QUESTION: LayoutBlock = {
  role: "question",
  lines: [
    "Para montar o orçamento, me envie:",
    "Data do evento",
    "Horário",
    "Quantidade de pessoas",
    "Como nos conheceu?",
    "Instagram",
    "Google",
    "Indicação",
    "Exemplo: 16/12, 18h às 23h, 40 pessoas",
    "https://casa.example/16/12",
  ],
};

const STAMP: LayoutBlock = { role: "stamp", lines: ["14:32"] };

const ANSWER: LayoutBlock = {
  role: "answer",
  lines: ["Confraternização", "16/12", "Das 18h às 23h", "30 pessoas"],
};

const EXAMPLE: PrintSuggestions = {
  data: { status: "parcial", value: { day: 16, month: 12 }, reason: "ano-ausente" },
  inicio: { status: "pronto", value: "18:00" },
  fim: { status: "pronto", value: "23:00", reason: "depois-das-22h" },
  quantidade: { status: "pronto", value: 30 },
  categoria: { status: "pronto", value: EventCategory.CORPORATE, reason: "somente-tipo-evento" },
  whatsapp: { status: "pronto", value: "(11) 98888-0000" },
  origem: { status: "ausente" },
};

const CASES: ProofCase[] = [
  {
    id: "exemplo-telefone",
    theme: "claro",
    blur: false,
    cropHeader: false,
    blocks: [HEADER, QUESTION, ANSWER, STAMP],
    expected: EXAMPLE,
  },
  {
    id: "recorte-sem-cabecalho",
    theme: "claro",
    blur: false,
    cropHeader: true,
    blocks: [HEADER, QUESTION, ANSWER, STAMP],
    expected: { ...EXAMPLE, whatsapp: { status: "ausente" } },
  },
  {
    id: "tema-escuro",
    theme: "escuro",
    blur: false,
    cropHeader: false,
    blocks: [HEADER, QUESTION, ANSWER, STAMP],
    expected: EXAMPLE,
  },
  {
    id: "imagem-borrada",
    theme: "claro",
    blur: true,
    cropHeader: false,
    blocks: [HEADER, QUESTION, ANSWER, STAMP],
    expected: EXAMPLE,
  },
  {
    id: "datas-conflitantes",
    theme: "claro",
    blur: false,
    cropHeader: false,
    blocks: [
      HEADER,
      QUESTION,
      {
        role: "answer",
        lines: ["pode ser 16/12 ou 20/12", "das 18h às 23h ou 19h às 22h"],
      },
      STAMP,
    ],
    expected: {
      data: { status: "ambiguo", reason: "datas-conflitantes", alternatives: [{ day: 16, month: 12 }, { day: 20, month: 12 }] },
      inicio: { status: "ambiguo", reason: "horarios-conflitantes", alternatives: ["18:00", "19:00"] },
      fim: { status: "ambiguo", reason: "horarios-conflitantes", alternatives: ["23:00", "22:00"] },
      quantidade: { status: "ausente" },
      categoria: { status: "ausente" },
      whatsapp: EXAMPLE.whatsapp,
      origem: { status: "ausente" },
    },
  },
  {
    id: "opcoes-na-mensagem-padrao",
    theme: "claro",
    blur: false,
    cropHeader: false,
    blocks: [HEADER, QUESTION, { role: "answer", lines: ["30 pessoas"] }, STAMP],
    expected: {
      data: { status: "ausente" },
      inicio: { status: "ausente" },
      fim: { status: "ausente" },
      quantidade: { status: "pronto", value: 30 },
      categoria: { status: "ausente" },
      whatsapp: EXAMPLE.whatsapp,
      origem: { status: "ausente" },
    },
  },
  {
    id: "resposta-longa",
    theme: "claro",
    blur: false,
    cropHeader: false,
    blocks: [
      HEADER,
      QUESTION,
      {
        role: "answer",
        lines: [
          "Oi, estamos organizando a confraternização da equipe.",
          "A data combinada é 16/12/2026, das 18h às 22h.",
          "Seremos 40 pessoas e o encontro será interno.",
          "Vi o espaço no Instagram e quero reservar.",
        ],
      },
      STAMP,
    ],
    expected: {
      data: { status: "pronto", value: { day: 16, month: 12, year: 2026 } },
      inicio: { status: "pronto", value: "18:00" },
      fim: { status: "pronto", value: "22:00" },
      quantidade: { status: "pronto", value: 40 },
      categoria: { status: "pronto", value: EventCategory.CORPORATE, reason: "somente-tipo-evento" },
      whatsapp: EXAMPLE.whatsapp,
      origem: { status: "pronto", value: TrafficSource.INSTAGRAM },
    },
  },
];

type MatrixRow = {
  id: string;
  layer: "parser" | "ocr";
  ms: number;
  fields: Record<FieldName, Verdict>;
  note?: string;
};

describe("matriz de extração com amostras sintéticas", () => {
  it.each([
    {
      lines: ["Maíra", "28/02 ou 7/03", "15h as 19h", "Aniversário", "80 pessoas"],
      name: "Maíra", start: "15:00", end: "19:00", guests: "80",
      category: EventCategory.BIRTHDAY, alternatives: 2,
    },
    {
      lines: ["Nome: Isadora", "Data do evento: 15/12", "Horário do início: 10h", "Horário do fim: 18h",
        "Tipo de evento: pool party de final de ano da", "empresa", "Número estimado de convidados: 40",
        "Como você conheceu:", "google"],
      name: "Isadora", start: "10:00", end: "18:00", guests: "40",
      category: EventCategory.CORPORATE, alternatives: 0,
    },
  ])("lê a imagem e prepara a aplicação de $name nos dois formulários", async (scenario) => {
    const image = renderProof({
      ...CASES[0],
      blocks: [HEADER, { role: "question", lines: ["Para montar o orçamento, me envie:", "Nome", "Data do evento"] },
        { role: "answer", lines: scenario.lines }],
    });
    const page = await recognizePrint(image.bytes, {
      width: image.width,
      height: image.height,
      workerOptions: {
        langPath: fileURLToPath(new URL("../../../node_modules/@tesseract.js-data/por/4.0.0_best_int", import.meta.url)),
        gzip: true,
        cacheMethod: "none",
      },
    });
    const suggestions = suggestPrintFields(page);
    expect(suggestions.nome?.value).toBe(scenario.name);
    expect(suggestions.data.alternatives?.length ?? 0).toBe(scenario.alternatives);
    if (scenario.name === "Isadora") expect(suggestions.origem.value).toBe(TrafficSource.GOOGLE);
    for (const modality of ["per-day", "per-person"] as const) {
      const snapshot = { type: ProposalType.EVENT, dirty: {} };
      const plan = reviewPrint({ modality, suggestions, snapshot });
      const { patch, issues } = editedReviewPatch({ plan, snapshot });
      expect(issues).toEqual([]);
      expect(patch).toMatchObject({
        completeClientName: scenario.name, startHour: scenario.start, endHour: scenario.end,
        guestNumber: scenario.guests, eventCategory: scenario.category,
      });
      expect(patch.date ?? patch.startDay).toBeUndefined();
    }
  }, 120000);

  it("compara o parser com o esperado antes de olhar a imagem", () => {
    for (const proof of CASES) {
      expect(suggestPrintFields(scriptedPage(proof)), proof.id).toEqual(proof.expected);
    }
  });

  it("mede o OCR à parte e não promove sugestão indevida", async () => {
    const rows = CASES.map((proof) => parserRow(proof));
    for (const proof of CASES) {
      rows.push(await ocrRow(proof));
    }

    const sharp = rows.filter((row) => row.layer === "ocr" && row.id !== "imagem-borrada");
    const incorrect = sharp.flatMap((row) =>
      FIELDS.filter((field) => row.fields[field] === "incorreto").map((field) => `${row.id}:${field}`),
    );
    expect(incorrect).toEqual([]);

    const example = rows.find((row) => row.layer === "ocr" && row.id === "exemplo-telefone");
    const omitted = FIELDS.filter((field) => example?.fields[field] === "omitido");
    expect(omitted, example?.note).toEqual([]);
  }, 600000);
});

function parserRow(proof: ProofCase): MatrixRow {
  const started = performance.now();
  const observed = suggestPrintFields(scriptedPage(proof));
  return {
    id: proof.id,
    layer: "parser",
    ms: Math.round(performance.now() - started),
    fields: judgeAll(proof.expected, observed),
  };
}

async function ocrRow(proof: ProofCase): Promise<MatrixRow> {
  const image = renderProof(proof);
  const checked = validatePrintImage(image.bytes);
  if (checked.ok === false) {
    return {
      id: proof.id,
      layer: "ocr",
      ms: 0,
      fields: failAll("omitido"),
      note: checked.message,
    };
  }

  const started = performance.now();
  const page = await recognizePrint(image.bytes, {
    width: checked.width,
    height: checked.height,
    workerOptions: {
      langPath: fileURLToPath(new URL("../../../node_modules/@tesseract.js-data/por/4.0.0_best_int", import.meta.url)),
      gzip: true,
      cacheMethod: "none",
    },
  });
  const ms = Math.round(performance.now() - started);
  const observed = suggestPrintFields(page);
  const fields = judgeAll(proof.expected, observed);
  const missed = FIELDS.some((field) => fields[field] !== "acerto");
  const preview = page.blocks.map((block) => block.text.replace(/\s+/g, " ").trim()).join(" | ").slice(0, 180);
  return {
    id: proof.id,
    layer: "ocr",
    ms,
    fields,
    note: missed ? `${page.blocks.length} linhas; ${preview}` : `${page.blocks.length} linhas`,
  };
}

function scriptedPage(proof: ProofCase): OcrPage {
  const height = proof.cropHeader ? 980 : 1400;
  const placed: Array<{ text: string; y: number; h: number }> = [];
  const block = (role: LayoutBlock["role"]) => proof.blocks.find((item) => item.role === role);

  if (!proof.cropHeader) {
    const header = block("header");
    if (header) placed.push({ text: header.lines.join("\n"), y: 24, h: 64 });
  }
  const question = block("question");
  if (question) placed.push({ text: question.lines.join("\n"), y: proof.cropHeader ? 36 : 280, h: 280 });
  const answer = block("answer");
  if (answer) {
    placed.push({
      text: answer.lines.join("\n"),
      y: proof.cropHeader ? 400 : 700,
      h: Math.max(80, answer.lines.length * 36),
    });
  }
  const stamp = block("stamp");
  if (stamp) placed.push({ text: stamp.lines.join("\n"), y: proof.cropHeader ? 820 : 1100, h: 24 });

  return {
    width: 800,
    height,
    blocks: placed.map((item) => ({
      text: item.text,
      bounds: { x0: 24, y0: item.y, x1: 760, y1: item.y + item.h },
    })),
  };
}

function renderProof(proof: ProofCase): { bytes: Uint8Array; width: number; height: number } {
  ensureFont();
  const width = 800;
  const contentHeight = 246 + proof.blocks.reduce((height, block) => height + 80 + block.lines.length * 46, 0);
  const height = Math.max(proof.cropHeader ? 980 : 1400, contentHeight);
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const theme = proof.theme === "escuro"
    ? { page: "#0b141a", ink: "#e9edef", bubble: "#1f2c34", header: "#1f2c34", headerInk: "#e9edef" }
    : { page: "#efeae2", ink: "#111b21", bubble: "#ffffff", header: "#075e54", headerInk: "#ffffff" };

  ctx.fillStyle = theme.page;
  ctx.fillRect(0, 0, width, height);
  ctx.font = "34px Arial";
  ctx.textBaseline = "top";
  if (proof.blur) ctx.filter = "blur(5px)";

  let y = 36;
  if (!proof.cropHeader) {
    ctx.fillStyle = theme.header;
    ctx.fillRect(0, 0, width, 130);
    ctx.fillStyle = theme.headerInk;
    ctx.fillText("Ana Souza", 28, 28);
    ctx.fillText("+55 11 98888-0000", 28, 74);
    y = 170;
  }

  for (const block of proof.blocks) {
    if (block.role === "header") continue;
    if (block.role === "stamp") {
      ctx.fillStyle = theme.ink;
      ctx.font = "28px Arial";
      ctx.fillText(block.lines[0], width - 140, y);
      y += 48;
      ctx.font = "34px Arial";
      continue;
    }
    const bubbleHeight = 24 + block.lines.length * 46;
    ctx.fillStyle = theme.bubble;
    ctx.fillRect(28, y, width - 56, bubbleHeight);
    ctx.fillStyle = theme.ink;
    block.lines.forEach((line, index) => {
      ctx.fillText(line, 48, y + 16 + index * 46);
    });
    y += bubbleHeight + 56;
  }

  return { bytes: new Uint8Array(canvas.toBuffer("image/png")), width, height };
}

function ensureFont() {
  if (GlobalFonts.has("Arial")) return;
  const path = process.platform === "win32"
    ? "C:\\Windows\\Fonts\\arial.ttf"
    : "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
  if (!existsSync(path) || !GlobalFonts.registerFromPath(path, "Arial")) {
    throw new Error("Fonte para a amostra sintética indisponível.");
  }
}

function judgeAll(expected: PrintSuggestions, observed: PrintSuggestions): Record<FieldName, Verdict> {
  return {
    data: judge(expected.data, observed.data),
    inicio: judge(expected.inicio, observed.inicio),
    fim: judge(expected.fim, observed.fim),
    quantidade: judge(expected.quantidade, observed.quantidade),
    categoria: judge(expected.categoria, observed.categoria),
    whatsapp: judge(expected.whatsapp, observed.whatsapp),
    origem: judge(expected.origem, observed.origem),
  };
}

function judge(expected: FieldSuggestion<unknown>, observed: FieldSuggestion<unknown>): Verdict {
  const sameValue = JSON.stringify(expected.value ?? null) === JSON.stringify(observed.value ?? null);
  if (expected.status === observed.status && sameValue) return "acerto";
  if (observed.value !== undefined && !sameValue) return "incorreto";
  const observedAccepts = observed.status === "pronto" || observed.status === "parcial";
  const expectedPending = expected.status === "ambiguo" || expected.status === "ausente";
  if (expectedPending && observedAccepts) return "incorreto";
  if (expected.value !== undefined && observed.value === undefined) return "omitido";
  if ((expected.status === "pronto" || expected.status === "parcial") && observed.status === "ausente") return "omitido";
  if (expectedPending && !observedAccepts) return "acerto";
  return "incorreto";
}

function failAll(verdict: Verdict): Record<FieldName, Verdict> {
  return {
    data: verdict,
    inicio: verdict,
    fim: verdict,
    quantidade: verdict,
    categoria: verdict,
    whatsapp: verdict,
    origem: verdict,
  };
}

