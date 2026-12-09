import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotificationDateTag } from "./notification-date-tag";

describe("tag de data na notificacao", () => {
  it("mostra Disponivel na ponta quando a data esta livre", () => {
    const html = renderToStaticMarkup(<NotificationDateTag availability="available" />);
    expect(html).toContain("Disponível");
    expect(html).toContain("bg-emerald-100");
    expect(html).toContain('role="status"');
  });

  it("mostra Ocupado quando a data cruza outro compromisso", () => {
    const html = renderToStaticMarkup(<NotificationDateTag availability="occupied" />);
    expect(html).toContain("Ocupado");
    expect(html).toContain("bg-red-100");
  });

  it("sem status nao renderiza tag", () => {
    expect(renderToStaticMarkup(<NotificationDateTag availability={null} />)).toBe("");
    expect(renderToStaticMarkup(<NotificationDateTag />)).toBe("");
  });
});
