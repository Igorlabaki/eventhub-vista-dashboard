import { describe, expect, it } from "vitest";
import { EventCategory, TrafficSource } from "@/types/proposal";
import type { OcrPage } from "./ocr-types";
import { suggestPrintFields } from "./suggest-print-fields";

const QUESTION = [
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
].join("\n");

describe("extração de data, horário e quantidade", () => {
  it("conserva dia e mês sem ano como parcial", () => {
    const result = suggestPrintFields(page([["16/12", 24, 220]]));
    expect(result.data).toEqual({ status: "parcial", value: { day: 16, month: 12 }, reason: "ano-ausente" });
  });

  it("aceita ano explícito e o mesmo dia repetido", () => {
    const result = suggestPrintFields(page([
      ["16/12", 24, 180],
      ["16/12/2026", 24, 240],
    ]));
    expect(result.data).toEqual({ status: "pronto", value: { day: 16, month: 12, year: 2026 } });
  });

  it("recusa data inválida, inclusive 29/02 fora do bissexto", () => {
    expect(suggestPrintFields(page([["31/02/2026", 24, 200]])).data).toEqual({
      status: "ausente",
      reason: "data-invalida",
    });
    expect(suggestPrintFields(page([["31/04", 24, 200]])).data).toEqual({
      status: "ausente",
      reason: "data-invalida",
    });
    expect(suggestPrintFields(page([["29/02/2023", 24, 200]])).data).toEqual({
      status: "ausente",
      reason: "data-invalida",
    });
    expect(suggestPrintFields(page([["29/02/2024", 24, 200]])).data).toEqual({
      status: "pronto",
      value: { day: 29, month: 2, year: 2024 },
    });
    expect(suggestPrintFields(page([["29/02", 24, 200]])).data).toEqual({
      status: "parcial",
      value: { day: 29, month: 2 },
      reason: "ano-ausente",
    });
  });

  it("não arredonda quantidade em faixa", () => {
    const ranged = suggestPrintFields(page([["30 a 40 pessoas", 24, 200]]));
    expect(ranged.quantidade).toEqual({ status: "ambiguo", reason: "quantidade-em-faixa" });
    expect(ranged.quantidade.value).toBeUndefined();

    const between = suggestPrintFields(page([["entre 30 e 40", 24, 200]]));
    expect(between.quantidade.status).toBe("ambiguo");
    expect(between.quantidade.value).toBeUndefined();
  });

  it("sugere quantidade inteira e ignora horários soltos do chat", () => {
    const result = suggestPrintFields(page([
      ["14:32", 250, 180, 40, 16],
      ["30 pessoas", 24, 200],
      ["18:05", 40, 260, 40, 16],
      ["ontem", 160, 140, 70, 16],
    ]));
    expect(result.quantidade).toEqual({ status: "pronto", value: 30 });
    expect(result.inicio).toEqual({ status: "ausente" });
    expect(result.fim).toEqual({ status: "ausente" });
  });

  it("deixa alternativas de data e horário para revisão", () => {
    const result = suggestPrintFields(page([["pode ser 16/12 ou 20/12\ndas 18h às 23h ou 19h às 22h", 24, 200, 240, 80]]));
    expect(result.data).toEqual({ status: "ambiguo", reason: "datas-conflitantes", alternatives: [{ day: 16, month: 12 }, { day: 20, month: 12 }] });
    expect(result.inicio).toEqual({ status: "ambiguo", reason: "horarios-conflitantes", alternatives: ["18:00", "19:00"] });
    expect(result.fim).toEqual({ status: "ambiguo", reason: "horarios-conflitantes", alternatives: ["23:00", "22:00"] });
    expect(result.data.value).toBeUndefined();
    expect(result.inicio.value).toBeUndefined();
  });

  it("lê intervalos explícitos e sinaliza fim depois das 22h e virada de dia", () => {
    const daily = suggestPrintFields(page([["18:30 até 22:00", 24, 200]]));
    expect(daily.inicio).toEqual({ status: "pronto", value: "18:30" });
    expect(daily.fim).toEqual({ status: "pronto", value: "22:00" });

    const late = suggestPrintFields(page([["Das 18h às 23h", 24, 200]]));
    expect(late.inicio).toEqual({ status: "pronto", value: "18:00" });
    expect(late.fim).toEqual({ status: "pronto", value: "23:00", reason: "depois-das-22h" });

    const stacked = suggestPrintFields(page([["Confraternização\n16/12\nDas 18h às 23h\n30 pessoas", 24, 200, 220, 110]]));
    expect(stacked.inicio).toEqual({ status: "pronto", value: "18:00" });
    expect(stacked.fim).toEqual({ status: "pronto", value: "23:00", reason: "depois-das-22h" });
    expect(stacked.quantidade).toEqual({ status: "pronto", value: 30 });
    expect(suggestPrintFields(page([["18h30 às 23h15", 24, 200]])).fim).toEqual({
      status: "pronto",
      value: "23:15",
      reason: "depois-das-22h",
    });

    const overnight = suggestPrintFields(page([["23h às 02h", 24, 200]]));
    expect(overnight.inicio).toEqual({ status: "ambiguo", value: "23:00", reason: "possivel-virada-de-dia" });
    expect(overnight.fim).toEqual({ status: "ambiguo", value: "02:00", reason: "possivel-virada-de-dia" });
  });

  it("ignora mensagem padrão, links e não decide autoria pela posição horizontal", () => {
    const result = suggestPrintFields(page([
      ["Casa Eventos", 80, 12, 160, 28],
      [QUESTION, 200, 160, 180, 220],
      ["14:32", 300, 390, 36, 16],
      ["20/01/2026\nDas 18:30 até 22:00\n30 pessoas\nhttps://foto.example/16/12", 16, 420, 200, 90],
    ]));
    expect(result.data).toEqual({ status: "pronto", value: { day: 20, month: 1, year: 2026 } });
    expect(result.inicio).toEqual({ status: "pronto", value: "18:30" });
    expect(result.fim).toEqual({ status: "pronto", value: "22:00" });
    expect(result.quantidade).toEqual({ status: "pronto", value: 30 });

    const onTheRight = suggestPrintFields(page([["16/12/2026", 260, 200]]));
    const onTheLeft = suggestPrintFields(page([["16/12/2026", 12, 200]]));
    expect(onTheRight.data).toEqual(onTheLeft.data);
  });

  it("reduz sugestão pronta quando o cabeçalho é de grupo ou há dois autores", () => {
    const group = suggestPrintFields(page([
      ["Churrasco da firma", 80, 8, 180, 24],
      ["5 participantes", 80, 36, 140, 20],
      ["16/12/2026", 24, 200],
    ]));
    expect(group.data).toEqual({
      status: "ambiguo",
      value: { day: 16, month: 12, year: 2026 },
      reason: "autoria-incerta",
    });

    const mixed = suggestPrintFields(page([["Ana: 16/12/2026\nBruno: combinado", 24, 200, 220, 70]]));
    expect(mixed.data.status).toBe("ambiguo");
    expect(mixed.data.reason).toBe("autoria-incerta");
  });
});

describe("categoria, WhatsApp e origem", () => {
  it("usa o telefone fictício do cabeçalho individual e não responde a origem pela pergunta", () => {
    const result = suggestPrintFields(page([
      ["Ana Souza", 70, 8, 180, 22],
      ["+55 11 98888-0000", 70, 34, 180, 22],
      [QUESTION, 180, 160, 190, 220],
      ["Confraternização\n16/12\nDas 18h às 23h\n30 pessoas", 16, 420, 210, 100],
    ]));

    expect(result.whatsapp).toEqual({ status: "pronto", value: "(11) 98888-0000" });
    expect(result.origem).toEqual({ status: "ausente" });
    expect(result.categoria).toEqual({
      status: "pronto",
      value: EventCategory.CORPORATE,
      reason: "somente-tipo-evento",
    });
    expect(result.data).toEqual({ status: "parcial", value: { day: 16, month: 12 }, reason: "ano-ausente" });
  });

  it("aceita a origem explícita e ignora a lista de opções da pergunta", () => {
    const menuOnly = suggestPrintFields(page([
      ["Instagram\nGoogle\nIndicação", 200, 180, 120, 72],
      ["30 pessoas", 20, 280],
    ]));
    expect(menuOnly.origem).toEqual({ status: "ausente" });

    const answered = suggestPrintFields(page([
      [QUESTION, 180, 160, 190, 220],
      ["Vim por indicação", 20, 420],
    ]));
    expect(answered.origem).toEqual({ status: "pronto", value: TrafficSource.FRIEND });

    const splitMenu = suggestPrintFields(page([
      ["Instagram", 200, 180],
      ["Google", 200, 220],
      ["Indicação", 200, 260],
      ["30 pessoas", 20, 360],
    ]));
    expect(splitMenu.origem).toEqual({ status: "ausente" });
    expect(splitMenu.quantidade).toEqual({ status: "pronto", value: 30 });

    const exampleLine = suggestPrintFields(page([
      ["Exemplo: 16/12, 18h às 23h, 40 pessoas", 20, 180, 240, 40],
      ["16/12/2026", 20, 280],
      ["30 pessoas", 20, 340],
    ]));
    expect(exampleLine.data).toEqual({ status: "pronto", value: { day: 16, month: 12, year: 2026 } });
    expect(exampleLine.quantidade).toEqual({ status: "pronto", value: 30 });
    expect(exampleLine.fim).toEqual({ status: "ausente" });
  });

  it("não sugere WhatsApp de grupo nem de número repetido de forma divergente", () => {
    const group = suggestPrintFields(page([
      ["Família Silva", 70, 8, 180, 22],
      ["4 participantes", 70, 34, 160, 20],
      ["+55 11 98888-0000", 70, 58, 180, 22],
      ["Confraternização", 20, 220],
    ]));
    expect(group.whatsapp).toEqual({ status: "ausente", reason: "cabecalho-de-grupo" });
    expect(group.categoria.status).not.toBe("pronto");

    const duplicated = suggestPrintFields(page([
      ["+55 11 98888-0000", 70, 8, 200, 22],
      ["11 98888-0000", 70, 36, 200, 22],
    ]));
    expect(duplicated.whatsapp).toEqual({ status: "pronto", value: "(11) 98888-0000" });

    const distinct = suggestPrintFields(page([
      ["11 98888-0000", 70, 8, 200, 22],
      ["11 97777-0000", 70, 36, 200, 22],
    ]));
    expect(distinct.whatsapp).toEqual({ status: "ambiguo", reason: "numeros-distintos" });
    expect(distinct.whatsapp.value).toBeUndefined();
  });

  it("ignora telefone no corpo da conversa e canal fora do enum", () => {
    const body = suggestPrintFields(page([
      ["Ana Souza", 70, 8, 160, 24],
      ["meu número é 11 97777-0000", 20, 200],
    ]));
    expect(body.whatsapp).toEqual({ status: "ausente" });

    const unknown = suggestPrintFields(page([["Conheci pelo YouTube", 20, 200]]));
    expect(unknown.origem).toEqual({ status: "ambiguo", reason: "selecao-manual" });
    expect(unknown.origem.value).toBeUndefined();
  });
});

describe("roteiro preenchido linha a linha", () => {
  const gloria = [
    "Nome: Glória",
    "• Data do evento: 19/12",
    "• Horario do inicio: 15h",
    "• Horario do fim: 21h",
    "• Tipo de evento (casamentos, aniversario, corporativo): corporativo",
    "• Número estimado de convidados: 70",
    "• Como você conheceu o AR756 (Instagram, Facebook, TikTok, Google ou outro)",
  ].join("\n");

  it("lê o roteiro da Glória e deixa os exemplos do enunciado de fora", () => {
    const result = suggestPrintFields(page([
      ["Glória", 70, 8, 180, 22],
      ["+55 11 93351-2029", 70, 34, 180, 22],
      [gloria, 16, 200, 300, 240],
    ]));

    expect(result.data).toEqual({ status: "parcial", value: { day: 19, month: 12 }, reason: "ano-ausente" });
    expect(result.inicio).toEqual({ status: "pronto", value: "15:00" });
    expect(result.fim).toEqual({ status: "pronto", value: "21:00" });
    expect(result.quantidade).toEqual({ status: "pronto", value: 70 });
    expect(result.categoria).toEqual({
      status: "pronto",
      value: EventCategory.CORPORATE,
      reason: "somente-tipo-evento",
    });
    expect(result.origem).toEqual({ status: "ausente" });
    expect(result.whatsapp).toEqual({ status: "pronto", value: "(11) 93351-2029" });
  });

  it("lê relógio avulso, intervalo no rótulo horário e origem só no valor", () => {
    const clocks = suggestPrintFields(page([[
      "Horário do início: 15h30\nHorário de término: 21:00\nQuantidade: 40",
      20, 200, 260, 80,
    ]]));
    expect(clocks.inicio).toEqual({ status: "pronto", value: "15:30" });
    expect(clocks.fim).toEqual({ status: "pronto", value: "21:00" });
    expect(clocks.quantidade).toEqual({ status: "pronto", value: 40 });

    const range = suggestPrintFields(page([["Horário: 18h às 23h", 20, 200]]));
    expect(range.inicio).toEqual({ status: "pronto", value: "18:00" });
    expect(range.fim).toEqual({ status: "pronto", value: "23:00", reason: "depois-das-22h" });

    const origin = suggestPrintFields(page([[
      "Como você conheceu o AR756 (Instagram, Facebook, TikTok, Google ou outro): Instagram",
      20, 200, 320, 40,
    ]]));
    expect(origin.origem).toEqual({ status: "pronto", value: TrafficSource.INSTAGRAM });
  });

  it("ignora o enunciado sem resposta e mantém conflito quando os dois caminhos divergem", () => {
    const bare = suggestPrintFields(page([[
      "Tipo de evento (casamentos, aniversario, corporativo)",
      20, 200, 280, 40,
    ]]));
    expect(bare.categoria).toEqual({ status: "ausente" });

    const ranged = suggestPrintFields(page([["Número estimado de convidados: 30 a 40", 20, 200, 280, 40]]));
    expect(ranged.quantidade).toEqual({ status: "ambiguo", reason: "quantidade-em-faixa" });

    const clash = suggestPrintFields(page([["Data do evento: 19/12\n20/12", 20, 200, 220, 60]]));
    expect(clash.data).toEqual({ status: "ambiguo", reason: "datas-conflitantes", alternatives: [{ day: 19, month: 12 }, { day: 20, month: 12 }] });
    expect(clash.data.value).toBeUndefined();

    const same = suggestPrintFields(page([[
      "Data do evento: 16/12/2026\n16/12/2026\nQuantidade: 30\n30 pessoas",
      20, 200, 240, 90,
    ]]));
    expect(same.data).toEqual({ status: "pronto", value: { day: 16, month: 12, year: 2026 } });
    expect(same.quantidade).toEqual({ status: "pronto", value: 30 });
  });
});

describe("respostas em prints inteiros", () => {
  it("sugere nome livre e mantém as duas datas", () => {
    const result = suggestPrintFields(page([
      [QUESTION, 180, 160, 190, 220],
      ["Maíra", 24, 440, 120, 15],
      ["28/02 ou 7/03", 24, 459, 150, 15],
      ["15h as 19h", 24, 478, 150, 15],
      ["Aniversário", 24, 497, 150, 15],
      ["80 pessoas", 24, 516, 150, 15],
    ]));
    expect(result).toMatchObject({
      nome: { status: "ambiguo", value: "Maíra", reason: "nome-inferido" },
      data: { alternatives: [{ day: 28, month: 2 }, { day: 7, month: 3 }] },
      inicio: { value: "15:00" },
      fim: { value: "19:00" },
      categoria: { value: EventCategory.BIRTHDAY },
      quantidade: { value: 80 },
      origem: { status: "ausente" },
    });
  });

  it.each(["10", "10h"])("lê o roteiro e continuações com início %s", (hour) => {
    const result = suggestPrintFields(page([
      [QUESTION, 180, 160, 190, 220],
      ["Oi!\nNome: Isadora\nData do evento: 15/12\n11:39 * Horário do início: " + hour +
        "\nHorário do fim: 18h\nTipo de evento (casamentos, aniversário, corporativo): pool party de final de ano da", 24, 440, 310, 95],
      ["empresa", 24, 537, 110, 15],
      ["1051 * Número estimado de convidados: 40", 24, 556, 300, 15],
      ["Como você conheceu (Instagram, Facebook, TikTok, Google ou outro):", 24, 575, 300, 15],
      ["google", 24, 594, 100, 15],
      ["e uma outra dúvida sobre a banda", 24, 660, 260, 15],
    ]));
    expect(result).toMatchObject({
      nome: { status: "pronto", value: "Isadora" },
      data: { status: "parcial", value: { day: 15, month: 12 } },
      inicio: { value: "10:00" },
      fim: { value: "18:00" },
      categoria: { value: EventCategory.CORPORATE },
      quantidade: { value: 40 },
      origem: { value: TrafficSource.GOOGLE },
    });
  });
});

function page(rows: Array<[string, number, number, number?, number?]>): OcrPage {
  return {
    width: 400,
    height: 800,
    blocks: rows.map(([text, x, y, w = 180, h = 36]) => ({
      text,
      bounds: { x0: x, y0: y, x1: x + w, y1: y + h },
    })),
  };
}

describe("roteiro com linhas separadas pelo OCR", () => {
  it("recupera rótulos numerados e valores na linha seguinte", () => {
    const result = suggestPrintFields(page([
      ["1. Data do evento:", 24, 160, 140, 16],
      ["17/01/2027", 24, 180, 140, 16],
      ["2) Horário de início:", 24, 200, 140, 16],
      ["13:30", 24, 220, 140, 16],
      ["3. Horário de término:", 24, 240, 140, 16],
      ["19:00", 24, 260, 140, 16],
      ["4. Nº de convidados:", 24, 280, 140, 16],
      ["65", 24, 300, 140, 16],
    ]));
    expect(result.data.value).toEqual({ day: 17, month: 1, year: 2027 });
    expect(result.inicio.value).toBe("13:30");
    expect(result.fim.value).toBe("19:00");
    expect(result.quantidade.value).toBe(65);
  });

  it("não usa o relógio de outra coluna ou uma lista de canais como resposta", () => {
    const result = suggestPrintFields(page([
      ["Horário de início:", 24, 160, 140, 16],
      ["13:30", 290, 180, 140, 16],
      ["Como nos conheceu?", 24, 220, 140, 16],
      ["Instagram", 24, 240, 140, 16],
      ["Google", 24, 260, 140, 16],
    ]));
    expect(result.inicio.status).toBe("ausente");
    expect(result.origem.status).toBe("ausente");
  });
});
