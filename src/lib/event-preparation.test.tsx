import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import { SectionedNav } from "@/components/sidebar/SectionedNav";
import { PreparationDetailBody, PreparationGeneral } from "@/components/proposal/PreparationPanels";
import { confirmationPhrase, preparationEntryPath, preparationNavItems } from "@/lib/event-preparation-nav";
import { serviceCommercialBlocks } from "@/lib/service-commercial-blocks";
import type { PreparationServiceView } from "@/services/event-preparation.service";

const icon = ClipboardList;

describe("navegação da preparação", () => {
  it("orçamento mostra o item desabilitado, sem bolinha e com a frase", () => {
    const items = preparationNavItems({ approved: false, services: [{ serviceId: "srv-1", name: "Serviço A", pending: true }] });
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[{ id: "preparacao", title: "Preparação de serviços", alwaysOpen: true, items: items.map((item) => ({ ...item, href: "/proposal/1/preparacao", icon })) }]}
          isCollapsed={false}
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("Disponível quando o orçamento virar evento");
    expect(html).toContain('data-nav-disabled="true"');
    expect(html).not.toContain("data-preparation-pending");
    expect(html).not.toContain("data-nav-badge");
  });

  it("no evento a bolinha fica no subitem e some quando não há pendência", () => {
    const items = preparationNavItems({
      approved: true,
      services: [
        { serviceId: "srv-1", name: "Serviço A", pending: true },
        { serviceId: "srv-2", name: "Serviço B", pending: false },
      ],
    });
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[{ id: "preparacao", title: "Preparação de serviços", alwaysOpen: true, items: items.map((item) => ({ ...item, href: `/proposal/1${item.path}`, icon })) }]}
          isCollapsed={false}
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(html.match(/data-preparation-pending="true"/g)).toHaveLength(1);
    expect(html).toContain("Serviço A");
    expect(html).toContain("Serviço B");
    expect(html).not.toContain("data-nav-badge");
  });

  it("sidebar recolhida alcança o subitem e o item desabilitado continua sem bolinha", () => {
    const disabled = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[{ id: "preparacao", title: "Preparação de serviços", alwaysOpen: true, items: [{ title: "Disponível quando o orçamento virar evento", href: "/p", icon, disabled: true, pending: false }] }]}
          isCollapsed
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(disabled).toContain('data-nav-disabled="true"');
    expect(disabled).not.toContain("data-preparation-pending");
    const enabled = renderToStaticMarkup(
      <MemoryRouter>
        <SectionedNav
          sections={[{ id: "preparacao", title: "Preparação de serviços", alwaysOpen: true, items: [{ title: "Serviço A", href: "/proposal/1/preparacao/srv-1", icon, pending: true }] }]}
          isCollapsed
          collapsedMode="always-open"
          isActive={() => false}
          onNavigate={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(enabled).toContain("/proposal/1/preparacao/srv-1");
  });
});

describe("entrada da preparação", () => {
  it("abre o primeiro serviço pendente e, sem pendência, o primeiro da lista", () => {
    expect(preparationEntryPath([
      { serviceId: "limpeza", pending: false },
      { serviceId: "recepcao", pending: true },
    ])).toBe("/preparacao/recepcao");
    expect(preparationEntryPath([{ serviceId: "limpeza", pending: false }])).toBe("/preparacao/limpeza");
    expect(preparationEntryPath([])).toBeNull();
  });
});

describe("página da preparação", () => {
  const service: PreparationServiceView = {
    serviceId: "srv-1",
    name: "Serviço A",
    pending: true,
    confirmedDates: 1,
    applicableDates: 2,
    dates: [
      { dateEventId: "sexta", startDate: "2026-12-11T18:00:00.000Z", endDate: "2026-12-11T23:00:00.000Z", type: "EVENT", contactIds: ["ana"], contacts: [{ id: "ana", name: "Ana", type: "TEAM_MEMBER" }], version: 1, confirmed: true },
      { dateEventId: "sabado", startDate: "2026-12-12T18:00:00.000Z", endDate: "2026-12-12T23:00:00.000Z", type: "EVENT", contactIds: [], contacts: [], version: 0, confirmed: false },
    ],
  };

  it("mostra 1 de 2 datas confirmadas e não confirma seleção vazia", () => {
    expect(confirmationPhrase(1, 2)).toBe("1 de 2 datas confirmadas");
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PreparationGeneral proposalId="prop-1" approved view={{ enabled: true, services: [service] }} />
        <PreparationDetailBody
          service={{ ...service, dates: [], applicableDates: 0, confirmedDates: 0, pending: false }}
          drafts={{}}
          contacts={[{ id: "ana", name: "Ana", type: "TEAM_MEMBER" }]}
          canEdit
          onToggle={() => undefined}
          onSave={() => undefined}
          onConfirmGroup={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(html).toContain("1 de 2 datas confirmadas");
    expect(html).toContain("Não há data operacional.");
    expect(html).not.toContain("Confirmar equipe");
  });

  it("consulta não mostra salvar nem confirmar", () => {
    const html = renderToStaticMarkup(
      <PreparationDetailBody
        service={service}
        drafts={{ sexta: ["ana"], sabado: [] }}
        contacts={[{ id: "ana", name: "Ana", type: "TEAM_MEMBER" }, { id: "bia", name: "Bia", type: "SUPPLIER" }]}
        canEdit={false}
        onToggle={() => undefined}
        onSave={() => undefined}
        onConfirmGroup={() => undefined}
      />,
    );
    expect(html).toContain("Quem vai fazer este serviço?");
    expect(html).toMatch(/role="checkbox"[^>]*disabled/);
    expect(html).not.toContain("Salvar");
    expect(html).not.toContain("Confirmar equipe");
    expect(html).not.toContain("Cadastrar parceiro");
  });

  it("edição mostra busca, grupos, salvar e confirmar sem repetir o botão do grupo", () => {
    const html = renderToStaticMarkup(
      <PreparationDetailBody
        service={{
          ...service,
          dates: [
            service.dates[0],
            { ...service.dates[1], endDate: "2026-12-13T02:00:00.000Z" },
          ],
        }}
        drafts={{ sexta: ["ana"], sabado: ["ana"] }}
        contacts={[{ id: "ana", name: "Ana", type: "TEAM_MEMBER" }, { id: "bia", name: "Bia", type: "SUPPLIER" }]}
        canEdit
        onToggle={() => undefined}
        onSave={() => undefined}
        onConfirmGroup={() => undefined}
      />,
    );
    expect(html).toContain("Quem vai fazer este serviço?");
    expect(html).toContain("1 de 2 datas confirmadas");
    expect(html).toContain("Buscar pessoa");
    expect(html).toContain("11 de dezembro de 2026");
    expect(html).toContain("18:00 às 23:00");
    expect(html).toContain("18:00 até 13/12/2026 às 02:00");
    expect(html).toContain("Equipe");
    expect(html).toContain("Parceiros");
    expect(html).toContain("Salvar rascunho");
    expect(html).toContain("Alterações não salvas");
    expect(html).toContain("Equipe confirmada");
    expect(html).toContain("Confirmar equipe para");
    expect(html).not.toContain(">Confirmar equipe<");
    expect(html).not.toContain("Cadastrar parceiro");
  });

  it("mostra as duas equipes no conflito, preserva a seleção e bloqueia a confirmação até a revisão", () => {
    const html = renderToStaticMarkup(
      <PreparationDetailBody
        service={service}
        drafts={{ sabado: ["ana"] }}
        contacts={[{ id: "ana", name: "Ana", type: "TEAM_MEMBER" }, { id: "bia", name: "Bia", type: "SUPPLIER" }]}
        canEdit
        conflicts={{ sabado: { contactIds: ["bia"] } }}
        onToggle={() => undefined}
        onSave={() => undefined}
        onConfirmGroup={() => undefined}
      />,
    );
    expect(html).toContain("Equipe salva</strong> · Bia");
    expect(html).toContain("Sua seleção</strong> · Ana");
    expect(html).toContain("Manter minha seleção");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Confirmar equipe para/);
  });
});

describe("blocos comerciais", () => {
  it("sem seção, sem arte e sem adicional não mostra bloco", () => {
    expect(serviceCommercialBlocks({ menu: [], gallery: null, addOns: [] }, { menu: null, gallery: [] })).toEqual({
      menu: false, gallery: false, addOns: false, attendance: false,
    });
  });

  it("seção sem itens mostra cardápio e a linha antiga permanece quando o catálogo está vazio", () => {
    expect(serviceCommercialBlocks({ menu: [{ name: "Entrada", items: [] }] }, { menu: [] }).menu).toBe(true);
    expect(serviceCommercialBlocks({ menu: [{ name: "Entrada", items: [{ name: "Item" }] }] }, { menu: null }).menu).toBe(true);
  });

  it("pessoas atendidas e meias só aparecem em PER_PERSON e o nome não escolhe o bloco", () => {
    expect(serviceCommercialBlocks({ pricingType: "PER_PERSON", menu: [] }).attendance).toBe(true);
    expect(serviceCommercialBlocks({ pricingType: "FIXED", menu: [], addOns: [{ name: "Extra" }] }).addOns).toBe(true);
    expect(serviceCommercialBlocks({ pricingType: "FIXED", gallery: [{ id: "art-1" }] }, { gallery: [] }).gallery).toBe(true);
  });
});
