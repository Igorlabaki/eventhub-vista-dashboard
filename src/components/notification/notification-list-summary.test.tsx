import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotificationListSummaryCards } from "./notification-list-summary";
import { NotificationListSummary } from "@/types/notification";

const titles = ["Último 1 dia", "Orçamentos hoje", "Últimos 7 dias", "Últimos 30 dias"];

function cardSlices(html: string) {
  const starts = titles.map((title) => html.indexOf(`>${title}<`));
  return Object.fromEntries(
    titles.map((title, index) => [title, html.slice(starts[index], starts[index + 1] ?? html.length)]),
  );
}

const summary: NotificationListSummary = {
  unread: 16,
  last1Day: 4,
  last7Days: 111,
  last30Days: 306,
  proposalsToday: 282,
  change: { last1Day: 25, last7Days: 12, last30Days: -8, proposalsToday: 0 },
};

describe("variacao nos cards de notificacoes", () => {
  it("mostra alta, queda e igual contra o periodo anterior", () => {
    const html = renderToStaticMarkup(<NotificationListSummaryCards summary={summary} />);
    const cards = cardSlices(html);
    const order = titles.map((title) => html.indexOf(`>${title}<`));
    expect(order.every((start, index) => index === 0 || start > order[index - 1])).toBe(true);
    expect(cards["Último 1 dia"]).toContain(">4<");
    expect(cards["Último 1 dia"]).toContain(">+25%<");
    expect(cards["Últimos 7 dias"]).toContain(">+12%<");
    expect(cards["Últimos 7 dias"]).toContain("text-emerald-600");
    expect(cards["Últimos 7 dias"]).toContain("12% acima do período anterior");
    expect(cards["Últimos 30 dias"]).toContain(">-8%<");
    expect(cards["Últimos 30 dias"]).toContain("text-red-600");
    expect(cards["Últimos 30 dias"]).toContain("8% abaixo do período anterior");
    expect(cards["Orçamentos hoje"]).toContain(">282<");
    expect(cards["Orçamentos hoje"]).toContain(">0%<");
    expect(cards["Orçamentos hoje"]).toContain("igual ao período anterior");
    expect(html).not.toContain("Orçamentos novos");
    expect(html).not.toContain("Não lidas");
  });

  it("mostra traco sem base e nunca fala de ano anterior", () => {
    const html = renderToStaticMarkup(
      <NotificationListSummaryCards
        summary={{ ...summary, proposalsToday: 0, change: { last1Day: null, last7Days: null, last30Days: 5, proposalsToday: null } }}
      />,
    );
    const cards = cardSlices(html);
    expect(cards["Último 1 dia"]).toContain("—");
    expect(cards["Último 1 dia"]).toContain("sem comparação com o período anterior");
    expect(cards["Últimos 7 dias"]).toContain("—");
    expect(cards["Últimos 7 dias"]).toContain("sem comparação com o período anterior");
    expect(cards["Orçamentos hoje"]).toContain("—");
    expect(html).not.toContain("Infinity");
    expect(html).not.toContain("ano anterior");
  });

  it("mostra a variacao do ultimo 1 dia", () => {
    const cards = cardSlices(renderToStaticMarkup(<NotificationListSummaryCards summary={summary} />));
    expect(cards["Último 1 dia"]).toContain(">4<");
    expect(cards["Último 1 dia"]).toContain(">+25%<");
    expect(cards["Último 1 dia"]).toContain("25% acima do período anterior");
  });

  it("deixa os cantos vazios quando o backend ainda nao manda a variacao", () => {
    const { change: _change, ...legacy } = summary;
    const html = renderToStaticMarkup(<NotificationListSummaryCards summary={legacy} />);
    expect(html).toContain(">111<");
    expect(html).not.toContain("%");
    expect(html).not.toContain("—");
  });
});
