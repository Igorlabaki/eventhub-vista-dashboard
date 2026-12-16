import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PanelContentLoading } from "./panel-content-loading";

describe("carregamento do painel", () => {
  it("mostra a marca EventHub acima do spinner", () => {
    const html = renderToStaticMarkup(<PanelContentLoading />);

    expect(html).toContain('data-panel-loading="content"');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="EventHub"');
    expect(html).toContain("animate-spin");
    expect(html.match(/animate-pulse/g)).toHaveLength(2);
    expect(html).toContain("sr-only");
    expect(html).toContain("Carregando");
    expect(html.indexOf('aria-label="EventHub"')).toBeLessThan(html.indexOf("animate-spin"));
    expect(html.indexOf("animate-pulse")).toBeLessThan(html.indexOf('aria-label="EventHub"'));
  });
});
