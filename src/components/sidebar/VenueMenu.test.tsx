import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { House } from "lucide-react";
import { describe, expect, it } from "vitest";
import { VenueMenu } from "./VenueMenu";
import { VenueContext } from "./VenueContext";
import { matchingGroups, orderSections } from "./nav-groups";

const item = (title: string, href: string) => ({ title, href, icon: House });
const groups = [
  { id: "daily", title: "Dia a dia", alwaysOpen: true, items: [
    { ...item("Logs", "/logs"), pinToEnd: true },
    item("Eventos", "/events"),
    { ...item("Documentação", "/docs"), afterTitle: "Eventos" },
    { ...item("Tarefas", "/tasks"), badge: 4 },
  ] },
  { id: "sales", title: "Comercial", alwaysOpen: false, items: [item("Metas/Preços", "/goals")] },
  { id: "house", title: "A casa", alwaysOpen: false, items: [
    { ...item("Apresentação", "https://example.org"), external: true },
  ] },
];
function menu(path: string, collapsed = false, hold = false) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}>
    <VenueMenu isActive={href => href === path} onNavigate={() => undefined}
      isCollapsed={collapsed} hold={hold} settings={item("Configurações", "/settings")} sections={groups} />
  </MemoryRouter>);
}

describe("navegação do espaço", () => {
  it("abre a seção da rota atual e mantém dia a dia e rodapé", () => {
    const html = menu("/goals");
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(2);
    expect(html).toMatch(/data-nav-section="sales"><button[^>]*aria-expanded="true"/);
    expect(html).toMatch(/data-nav-section="house"><button[^>]*aria-expanded="false"/);
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('href="/settings"');
    expect(html).toContain('data-nav-badge="true"');
  });
  it("preserva a política de ícones e suspende busca em transição", () => {
    const html = menu("/events", true);
    expect(html).toContain('href="/events"');
    expect(html).toContain('href="/settings"');
    expect(html).not.toContain('href="/goals"');
    expect(menu("/events", false, true)).not.toContain("Buscar no espaço");
  });
  it("busca somente nos itens disponíveis, inclusive após perda de acesso", () => {
    expect(matchingGroups(groups, " PRECOS ")[0].items[0].href).toBe("/goals");
    expect(matchingGroups(groups.slice(0, 1), "preços")).toEqual([]);
    expect(matchingGroups(groups, "apresentacao")[0].items[0].external).toBe(true);
    expect(matchingGroups([], "")).toEqual([]);
  });
  it("mantém a ordem dos itens sem mutar a entrada", () => {
    expect(orderSections(groups)[0].items.map(i => i.href)).toEqual(["/tasks", "/events", "/docs", "/logs"]);
    expect(groups[0].items[0].href).toBe("/logs");
  });
  it("mantém o seletor disponível sem organização carregada", () => {
    const html = renderToStaticMarkup(<MemoryRouter><VenueContext venueName="AR756" mobile
      onNavigate={() => undefined} /></MemoryRouter>);
    expect(html).toContain("AR756");
    expect(html).toContain("Espaço atual");
    expect(html).not.toContain("undefined/venues");
  });
});
