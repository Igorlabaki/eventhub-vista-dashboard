import { describe, expect, it } from "vitest";
import { averageMonths, buildCategorySlices, buildReportModel, YearTotals } from "./report-metrics";

const months = [291, 187, 211, 189, 169, 158, 108, 156, 150, 201, 245, 340];

const current: YearTotals = {
  count: 2405,
  amount: 2405 * 7971.25,
  guests: 2405 * 55,
  approved: 41,
  proposals: 2405,
};

const previous: YearTotals = {
  count: 1730,
  amount: 1730 * 7117.1875,
  guests: 1730 * 52.38,
  approved: 24,
  proposals: 1730,
};

function model(overrides: Partial<Parameters<typeof buildReportModel>[0]> = {}) {
  return buildReportModel({
    kind: "orcamentos",
    year: "2026",
    previousYear: "2025",
    current,
    previous,
    countMonths: months,
    amountMonths: months.map((count) => count * 7971.25),
    guestMonths: months.map((count) => count * 55),
    approvedMonths: months.map(() => 0),
    proposalMonths: months,
    traffic: [
      { name: "other", count: 975 },
      { name: "instagram", count: 531 },
      { name: "tikTok", count: 397 },
      { name: "google", count: 386 },
      { name: "friend", count: 72 },
      { name: "airbnb", count: 34 },
      { name: "facebook", count: 10 },
    ],
    ...overrides,
  });
}

describe("relatorio anual no formato da referencia", () => {
  it("marco usa o indice 2, compara com marco do ano anterior e esconde o melhor mes", () => {
    const report = model({
      month: 3,
      previousMonths: {
        count: months.map((count) => count - 100),
        approved: months.map(() => 1),
        proposals: months.map((count) => count - 100),
        amount: months.map((count) => (count - 100) * 7971.25),
        guests: months.map((count) => (count - 100) * 55),
      },
    });

    expect(report.kpis[0].value).toBe("211");
    expect(report.kpis[0].delta.text).toContain("2025");
    expect(report.chartSubtitle).toBe("Março de 2026");
    expect(report.bestMonth).toBeNull();
    expect(report.quantitySeries).toHaveLength(12);
    expect(report.quantitySeries[2]).toBe(211);
  });

  it("monta os indicadores, o melhor mes e os canais com os numeros do ano", () => {
    const report = model();

    expect(report.kpis.map((kpi) => kpi.value)).toEqual(["2405", "1,7%", expect.stringContaining("7.971,25"), "55"]);
    expect(report.kpis[0].delta.text).toBe("+39% em relação a 2025");
    expect(report.kpis[1].delta.text).toBe("+0,3 p.p. vs. 2025");
    expect(report.kpis[2].delta.text).toBe("+12% vs. 2025");
    expect(report.kpis[3].delta.text).toBe("+5% vs. 2025");
    expect(report.bestMonth).toBe("Dezembro");
    expect(report.participationLabel).toBe("Participação de dezembro");
    expect(report.participation).toBe("14%");
    expect(report.topChannel).toBe("Outros (41%)");
    expect(report.socialLeader).toBe("Instagram");
    expect(report.traffic[0]).toMatchObject({ name: "Outros", value: 975, percent: 41 });
    expect(report.traffic.map((item) => item.name)).toEqual(expect.arrayContaining(["Vendedor", "ChatGPT", "Amigos"]));
    expect(report.chartTitle).toBe("Orçamentos por mês");
  });

  it("nao inventa variacao quando o ano anterior nao tem base", () => {
    const report = model({
      previous: { count: 0, amount: 0, guests: 0, approved: 0, proposals: 0 },
    });

    expect(report.kpis.every((kpi) => kpi.delta.text === null)).toBe(true);
    expect(report.kpis[0].delta.aria).toBe("sem comparação com o ano anterior");
    expect(report.kpis[0].value).toBe("2405");
  });

  it("nao destaca mes nem canal quando a serie esta zerada", () => {
    const report = model({
      current: { count: 0, amount: 0, guests: 0, approved: 0, proposals: 0 },
      previous: null,
      countMonths: [],
      amountMonths: [],
      guestMonths: [],
      approvedMonths: [],
      proposalMonths: [],
      traffic: [],
    });

    expect(report.bestMonth).toBeNull();
    expect(report.participation).toBeNull();
    expect(report.participationLabel).toBe("Participação do mês");
    expect(report.topChannel).toBeNull();
    expect(report.socialLeader).toBeNull();
    expect(report.kpis[3].value).toBe("0");
  });

  it("escolhe o mes mais tarde no empate e o social com mais entradas", () => {
    const report = model({
      countMonths: [0, 0, 10, 0, 0, 10, 0, 0, 0, 0, 0, 0],
      traffic: [
        { name: "instagram", count: 2 },
        { name: "facebook", count: 9 },
        { name: "other", count: 40 },
      ],
    });

    expect(report.bestMonth).toBe("Junho");
    expect(report.socialLeader).toBe("Facebook");
    expect(report.topChannel).toBe("Outros (78%)");
    const separated = model({
      traffic: [
        { name: "seller", count: 3 },
        { name: "chatgpt", count: 2 },
        { name: "friend", count: 1 },
      ],
    });
    expect(separated.traffic.filter((item) => item.value > 0).map((item) => item.name)).toEqual(["Vendedor", "ChatGPT", "Amigos"]);
  });

  it("monta a serie do ano anterior para quantidade e conversao", () => {
    const report = model({
      previousMonths: {
        count: [10, 20],
        approved: [1, 0],
        proposals: [10, 0],
      },
    });

    expect(report.previousLabel).toBe("2025");
    expect(report.previousQuantitySeries).toEqual([10, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(report.previousConversionSeries?.slice(0, 3)).toEqual([10, null, null]);
  });

  it("nao desenha ano anterior nem media sem dado", () => {
    const report = model();

    expect(report.previousQuantitySeries).toBeNull();
    expect(report.previousConversionSeries).toBeNull();
    expect(report.averageQuantitySeries).toBeNull();
    expect(report.averageConversionSeries).toBeNull();
  });

  it("usa a media de quantidade e a taxa agregada que vem da rota", () => {
    const report = model({ averageMonths: { count: [187.5, 0], rate: [12.5, 0] } });

    expect(report.averageQuantitySeries?.slice(0, 3)).toEqual([187.5, 0, 0]);
    expect(report.averageConversionSeries?.slice(0, 3)).toEqual([12.5, 0, 0]);
  });

  it("le a media de orcamentos ou de aprovados pelos nomes dos meses", () => {
    const points = [
      { month: "fev.", proposals: 4, approved: 1, rate: 25 },
      { month: "jan.", proposals: 2, approved: 2, rate: 100 },
    ];

    expect(averageMonths(points, "proposals")?.count.slice(0, 3)).toEqual([2, 4, 0]);
    expect(averageMonths(points, "approved")?.count.slice(0, 3)).toEqual([2, 1, 0]);
    expect(averageMonths(points, "approved")?.rate.slice(0, 3)).toEqual([100, 25, 0]);
    expect(averageMonths([], "proposals")).toBeNull();
    expect(averageMonths(undefined, "proposals")).toBeNull();
  });

  it("troca os rotulos na aba de eventos", () => {
    const report = model({ kind: "eventos" });

    expect(report.kpis[0].label).toBe("Total de eventos");
    expect(report.chartTitle).toBe("Eventos por mês");
    expect(report.chartSubtitle).toBe("Evolução mensal de eventos em 2026");
    expect(report.quantityToggle).toBe("Eventos");
    expect(report.leadsSubtitle).toBe("Canais de entrada dos eventos");
    expect(report.categoriesSubtitle).toBe("Eventos de 2026 por categoria do evento");
    expect(report.categoriesNoun).toBe("eventos");
  });
});

describe("distribuicao por categoria do evento", () => {
  it("ordena da maior para a menor, tira categoria zerada e nomeia o sem categoria", () => {
    const slices = buildCategorySlices([
      { key: "CORPORATE", count: 10 },
      { key: "BIRTHDAY", count: 31 },
      { key: "WEDDING", count: 0 },
      { key: null, count: 40 },
    ]);

    expect(slices.map((slice) => slice.name)).toEqual(["Sem categoria", "Aniversário", "Empresarial / confraternização"]);
    expect(slices.map((slice) => slice.value)).toEqual([40, 31, 10]);
    expect(slices.map((slice) => slice.amount)).toEqual([0, 0, 0]);
  });

  it("soma o valor real na mesma categoria e mantem a porcentagem pela quantidade", () => {
    const slices = buildCategorySlices([
      { key: "BIRTHDAY", count: 2, amount: 1000 },
      { key: "BIRTHDAY", count: 1, amount: 500 },
      { key: "WEDDING", count: 1, amount: 0 },
    ]);

    expect(slices.map((slice) => slice.name)).toEqual(["Aniversário", "Casamento"]);
    expect(slices.map((slice) => slice.value)).toEqual([3, 1]);
    expect(slices.map((slice) => slice.amount)).toEqual([1500, 0]);
    expect(slices.map((slice) => slice.percent)).toEqual([75, 25]);
  });

  it("percentuais somam 100 mesmo com arredondamento", () => {
    const slices = buildCategorySlices([
      { key: "CORPORATE", count: 1 },
      { key: "BIRTHDAY", count: 1 },
      { key: "WEDDING", count: 1 },
    ]);

    expect(slices.map((slice) => slice.percent).sort()).toEqual([33, 33, 34]);
    expect(slices.reduce((sum, slice) => sum + slice.percent, 0)).toBe(100);
  });

  it("uma categoria so fica com 100%", () => {
    expect(buildCategorySlices([{ key: "WEDDING", count: 7 }])).toEqual([
      expect.objectContaining({ name: "Casamento", value: 7, percent: 100 }),
    ]);
  });

  it("valor desconhecido soma em Outro", () => {
    const slices = buildCategorySlices([
      { key: "OTHER", count: 2, amount: 30 },
      { key: "FESTA", count: 3, amount: 50 },
    ]);

    expect(slices).toEqual([expect.objectContaining({ name: "Outro", value: 5, amount: 80, percent: 100 })]);
  });

  it("sem dado nao gera fatia e o total do modelo fica zero", () => {
    expect(buildCategorySlices(undefined)).toEqual([]);
    expect(buildCategorySlices([{ key: null, count: 0 }])).toEqual([]);
    expect(model().categoriesTotal).toBe(0);
  });

  it("total da rosca e a soma das categorias", () => {
    const report = model({ categories: [{ key: "BIRTHDAY", count: 3 }, { key: null, count: 2 }] });

    expect(report.categoriesTotal).toBe(5);
    expect(report.categoriesSubtitle).toBe("Orçamentos de 2026 por categoria do evento");
  });
});
it("distingue ausência de propostas de conversão zero", () => {
  const report = model({month: 1, proposalMonths: [0, 10], approvedMonths: [0, 0], countMonths: [0, 10]});
  expect(report.conversionSeries.slice(0, 2)).toEqual([null, 0]);
  expect(report.kpis[1].value).toBe("indisponível");
  expect(report.kpis[2].value).toBe("indisponível");
});
