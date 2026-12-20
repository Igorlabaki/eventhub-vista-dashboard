import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { describe, expect, it } from "vitest";
import { toScheduleEvent } from "@/lib/venue-schedule";
import { DateEventType, type DateEvent } from "@/types/dateEvent";
import { EventCategory } from "@/types/proposal";
import { Permissions } from "@/types/permissions";
import { VenueScheduleDetails } from "./VenueScheduleDetails";
import type { EventPendency } from "@/lib/event-pendencies";

function renderDetails(type: DateEventType, permissions: Permissions[], linked = true, canReschedule = true, pendencies?: EventPendency[], myConfirmedServices?: DateEvent["myConfirmedServices"]) {
  const proposalId = linked ? "proposal-1" : undefined;
  const event = toScheduleEvent({
    id: "event-1",
    type,
    title: "Compromisso",
    startDate: "2026-12-10T18:15:00.000Z",
    endDate: "2026-12-11T02:00:00.000Z",
    venueId: "venue-1",
    myConfirmedServices,
    proposalId,
    proposal: linked ? {
      completeClientName: "Marina Silva",
      completeCompanyName: "Empresa Azul",
      eventCategory: EventCategory.CORPORATE,
      approved: true,
      guestNumber: 40,
      whatsapp: "+55 11 98765-4321",
      email: "marina@example.com",
      description: "Recepção ao ar livre",
      publicCode: "ABCD1234",
      canReschedule,
    } : null,
  } as DateEvent)!;
  return renderToStaticMarkup(
    <StaticRouter location="/venue/venue-1/schedule">
      <VenueScheduleDetails event={event} permissions={permissions} onEdit={() => {}} pendencies={pendencies} includeEventDate={!!pendencies} />
    </StaticRouter>
  );
}

describe("Detalhes da Agenda", () => {
  it("mostra vários serviços próprios uma vez junto das pendências, sem permissões de proposta", () => {
    const html = renderDetails(DateEventType.EVENT, [Permissions.VIEW_VENUE_CALENDAR], true, true, [
      { kind: "SERVICE_TEAM_MISSING", serviceId: "photo", name: "Fotografia" },
    ], [
      { serviceId: "reception", name: "Recepcionista" },
      { serviceId: "security", name: "Segurança" },
    ]);
    expect(html).toContain("Você está escalado · Recepcionista, Segurança");
    expect(html.match(/Você está escalado/g)).toHaveLength(1);
    expect(html).toContain("Fotografia sem equipe");
    expect(html).not.toContain("Marina Silva");
    expect(renderDetails(DateEventType.EVENT, [Permissions.VIEW_VENUE_CALENDAR])).not.toContain("Você está escalado");
  });

  it("mostra o resumo das pendências e mantém a data ao abrir o evento", () => {
    const html = renderDetails(DateEventType.EVENT, [Permissions.VIEW_PROPOSAL_INFO], true, true, [
      { kind: "GUEST_LIST_INCOMPLETE", registered: 30, expected: 40, missing: 10 },
      { kind: "SERVICE_TEAM_MISSING", serviceId: "photo", name: "Fotografia" },
    ]);
    expect(html).toContain("2 pendências");
    expect(html).toContain("30 de 40 convidados previstos");
    expect(html).toContain("Fotografia sem equipe");
    expect(html).toContain('href="/proposal/proposal-1?dateEventId=event-1"');
  });

  it("mostra o resumo e conecta os atalhos ao evento vinculado", () => {
    const html = renderDetails(DateEventType.EVENT, [
      Permissions.VIEW_PROPOSAL_INFO, Permissions.VIEW_PROPOSAL_PERSONAL_INFO,
      Permissions.VIEW_PROPOSAL_ATTENDANCE_LIST, Permissions.EDIT_VENUE_PROPOSALS,
      Permissions.VIEW_PROPOSAL_SCHEDULE, Permissions.VIEW_PROPOSAL_DATES, Permissions.EDIT_PROPOSAL_DATES,
    ]);

    for (const label of ["Empresa Azul", "Empresarial / confraternização", "Fechado", "Convidados previstos",
      "10/12/2026 a 11/12/2026", "18:15 – 02:00", "Recepção ao ar livre", "Alterar data e horário"]) {
      expect(html).toContain(label);
    }
    for (const path of ["", "/attendance-list", "/edit", "/schedule"]) {
      expect(html).toContain(`href="/proposal/proposal-1${path}"`);
    }
    expect(html).toContain("grid grid-cols-2");
    expect(html).toContain("<div><dt>Cliente</dt><dd>Empresa Azul</dd></div><div><dt>Categoria</dt>");
    expect(html).toMatch(/Recepção ao ar livre.*aria-label="Atalhos do compromisso"/);
  });

  it("mostra as ações da visita conforme os dados e as permissões", () => {
    const html = renderDetails(DateEventType.VISIT, [
      Permissions.VIEW_PROPOSAL_INFO, Permissions.VIEW_PROPOSAL_PERSONAL_INFO,
      Permissions.SEND_PROPOSAL_TEXT, Permissions.VIEW_PROPOSAL_DATES, Permissions.EDIT_PROPOSAL_DATES,
    ]);
    expect(html).toContain("Marina Silva");
    expect(html).toContain("marina@example.com");
    expect(html).toContain("https://wa.me/5511987654321");
    expect(html).toContain("Observações do orçamento");
    expect(html).toContain("Orçamento vinculado");
    expect(html).toContain("ABCD1234");
    expect(html).toContain("Ver orçamento");
    expect(html).toContain("Reagendar visita");
    expect(html).not.toContain("Lista de convidados");

    const limited = renderDetails(DateEventType.VISIT, [Permissions.VIEW_PROPOSAL_INFO]);
    expect(limited).toContain("Ver orçamento");
    for (const label of ["Marina Silva", "marina@example.com", "WhatsApp", "Reagendar visita"]) {
      expect(limited).not.toContain(label);
    }
  });

  it("mantém a edição de um registro avulso sem apresentar atalhos da proposta", () => {
    const html = renderDetails(DateEventType.EVENT, Object.values(Permissions), false);
    expect(html).toContain("Editar data");
    expect(html).not.toContain("Lista de convidados");
    expect(html).not.toContain("/proposal/");
  });

  it("permite reagendar uma visita avulsa pela permissão da Agenda", () => {
    const html = renderDetails(DateEventType.VISIT, [Permissions.EDIT_VENUE_CALENDAR], false);
    expect(html).toContain("Reagendar visita");
    expect(html).not.toContain("Ver orçamento");
    expect(html).not.toContain("WhatsApp");
  });

  it("separa a edição do evento do reagendamento bloqueado pelo orçamento", () => {
    const html = renderDetails(DateEventType.EVENT, Object.values(Permissions), true, false);
    expect(html).toContain("Editar evento");
    expect(html).not.toContain("Alterar data e horário");
  });
});
