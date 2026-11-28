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
    expect(result.data).toEqual({ status: "ambiguo", reason: "datas-conflitantes" });
    expect(result.inicio).toEqual({ status: "ambiguo", reason: "horarios-conflitantes" });
    expect(result.fim).toEqual({ status: "ambiguo", reason: "horarios-conflitantes" });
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
