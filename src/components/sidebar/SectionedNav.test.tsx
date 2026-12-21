import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { Bell, LayoutDashboard } from "lucide-react";
import { describe, expect, it } from "vitest";
import { SectionedNav } from "./SectionedNav";

const icon = LayoutDashboard;

function markup(pathname: string, collapsed = false) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <SectionedNav
        heading="AR756"
        sections={[
          {
            id: "dia-a-dia",
            title: "Dia a dia",
            alwaysOpen: true,
            items: [
              { title: "Logs", href: "/venue/1/logs", icon, pinToEnd: true },
              { title: "Visão Geral", href: "/venue/1", icon },
              { title: "Eventos", href: "/venue/1/events", icon },
              { title: "Documentação", href: "/venue/1/documentation", icon, afterTitle: "Eventos" },
              { title: "Notificações", href: "/venue/1/notifications", icon: Bell },
            ],
          },
          {
            id: "comercial",
            title: "Comercial",
            alwaysOpen: false,
            items: [{ title: "Serviços", href: "/venue/1/services", icon }],
          },
          {
            id: "a-casa",
            title: "A casa",
            alwaysOpen: false,
            items: [{ title: "Regras", href: "/venue/1/rules", icon }],
          },
        ]}
        settings={{ title: "Configurações", href: "/venue/1/settings", icon }}
        isCollapsed={collapsed}
        collapsedMode="always-open"
        isActive={(href) => href === pathname}
        onNavigate={() => undefined}
      />
    </MemoryRouter>,
  );
}

describe("SectionedNav", () => {
  it("mostra todos os grupos abertos e o nome do registro acima dos rotulos", () => {
    const html = markup("/venue/1/rules");

    expect(html).toContain("Dia a dia");
    expect(html).toContain("Visão Geral");
    expect(html.indexOf(">Logs<")).toBeGreaterThan(html.indexOf(">Notificações<"));
    expect(html).toContain("Serviços");
    expect(html).toContain(">Regras<");
    expect(html).not.toContain("aria-expanded");
    expect(html).not.toContain('data-state="closed"');
    expect(html).toContain('data-nav-settings="true"');

    const headingClass = html.match(/data-nav-heading="true" class="([^"]+)"/)?.[1] ?? "";
    expect(html).toContain(">AR756<");
    expect(headingClass).toContain("text-gray-900");
    expect(headingClass).toContain("normal-case");
    expect(headingClass).not.toContain("uppercase");
  });

  it("mantém Documentação imediatamente abaixo de Eventos no menu", () => {
    const html = markup("/venue/1/documentation");
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((entry) => entry[1]);
    expect(links[links.indexOf("/venue/1/events") + 1]).toBe("/venue/1/documentation");
  });

  it("abre um item externo em outra aba, fora da rota interna", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[
            {
              id: "falar",
              title: "Falar com o cliente",
              alwaysOpen: true,
              items: [
                {
                  title: "Link do evento",
                  href: "https://event-hub-dashboard.vercel.app/proposal/proposal-1/links",
                  icon,
                  external: true,
                },
              ],
            },
          ]}
          isCollapsed={false}
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('href="https://event-hub-dashboard.vercel.app/proposal/proposal-1/links"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain("/event-link");
    expect(html).not.toContain("localhost");
  });

  it("abre contato e orcamento como botao, sem trocar de pagina", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[
            {
              id: "falar",
              title: "Falar com o cliente",
              alwaysOpen: true,
              items: [
                { title: "Entrar em contato", href: "contact", icon, dialog: "contact" },
                { title: "Enviar Orçamento", href: "proposal", icon, dialog: "proposal" },
                { title: "Visão Geral", href: "/proposal/1", icon },
              ],
            },
          ]}
          isCollapsed={false}
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain(">Entrar em contato<");
    expect(html).toContain(">Enviar Orçamento<");
    expect(html).not.toContain("/send-message");
    expect(html).not.toContain("/send-proposal");
    expect(html).toContain('href="/proposal/1"');
  });

  it("rola a lista com a barra do app e so reserva o espaco dela com a sidebar aberta", () => {
    const scrollClass = (html: string) =>
      html.match(/data-nav-scroll="true" class="([^"]+)"/)?.[1] ?? "";

    const openHtml = markup("/venue/1");
    const open = scrollClass(openHtml);
    expect(open).toContain("scrollbar-eventhub");
    expect(open).toContain("overflow-y-auto");
    expect(open).toContain("overflow-x-hidden");
    expect(open).toContain("overscroll-y-contain");
    expect(open).toContain("[scrollbar-gutter:stable]");
    expect(openHtml.indexOf('data-nav-settings="true"')).toBeGreaterThan(
      openHtml.indexOf('data-nav-scroll="true"'),
    );

    const collapsed = scrollClass(markup("/venue/1", true));
    expect(collapsed).toContain("scrollbar-eventhub");
    expect(collapsed).not.toContain("[scrollbar-gutter:stable]");
  });

  it("mostra a bolinha vermelha so no item com nao lidas e some com zero", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[
            {
              id: "dia-a-dia",
              title: "Dia a dia",
              alwaysOpen: true,
              items: [
                { title: "Visão Geral", href: "/venue/1", icon },
                { title: "Notificações", href: "/venue/1/notifications", icon: Bell, badge: 4 },
              ],
            },
          ]}
          isCollapsed={false}
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('data-nav-badge="true"');
    expect(html).toContain(">4<");
    expect(html).toContain("bg-red-600");
    expect(html).toContain('aria-label="Notificações, 4 não lidas"');
    expect(html.match(/data-nav-badge="true"/g)).toHaveLength(1);
    expect(html).not.toContain("Visão Geral,");
  });

  it("abrevia a bolinha e a coloca no icone quando a sidebar esta recolhida", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[
            {
              id: "dia-a-dia",
              title: "Dia a dia",
              alwaysOpen: true,
              items: [{ title: "Notificações", href: "/venue/1/notifications", icon: Bell, badge: 120 }],
            },
          ]}
          isCollapsed
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );

    expect(html).toContain(">99+<");
    expect(html).toContain("absolute");
    expect(html).toContain('aria-label="Notificações, mais de 99 não lidas"');
    expect(html).not.toContain(">Notificações<");
  });

  it("mostra os itens do subtitulo do mais curto ao mais largo", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[
            {
              id: "comercial",
              title: "Comercial",
              alwaysOpen: true,
              items: [
                { title: "Metas/Preços", href: "/goals", icon },
                { title: "Despesas", href: "/expenses", icon },
                { title: "Serviços", href: "/services", icon },
                { title: "Relatórios", href: "/reports", icon },
                { title: "Contatos", href: "/contacts", icon },
              ],
            },
          ]}
          isCollapsed={false}
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );

    const positions = ["Serviços", "Contatos", "Despesas", "Relatórios", "Metas/Preços"].map((title) =>
      html.indexOf(`>${title}<`),
    );
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((left, right) => left - right)).toEqual(positions);
  });

  it("no modo recolhido mostra o dia a dia e configuracoes, sem os outros grupos", () => {
    const html = markup("/venue/1", true);

    expect(html).toContain("Visão Geral");
    expect(html).toContain("Configurações");
    expect(html).not.toContain("Comercial");
    expect(html).not.toContain("Serviços");
    expect(html).not.toContain("Regras");
  });
});
