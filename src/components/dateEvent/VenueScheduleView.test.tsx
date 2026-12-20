import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useIsMobile } from "@/hooks/use-mobile";
import { VenueScheduleView } from "./VenueScheduleView";
import { format, getDay, parse, startOfWeek } from "date-fns";
import type { ComponentType } from "react";
import { ptBR } from "date-fns/locale";
import { dateFnsLocalizer } from "react-big-calendar";
import { toScheduleEvent, type ScheduleEvent } from "@/lib/venue-schedule";
import { DateEventType, type DateEvent } from "@/types/dateEvent";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: vi.fn() }));
vi.mock("react-big-calendar", async (importOriginal) => ({
  ...await importOriginal<typeof import("react-big-calendar")>(),
  // The calendar measures row height in the DOM before rendering the month cards.
  Calendar: ({ events, components: { event: EventCard } }: {
    events: ScheduleEvent[];
    components: { event: ComponentType<{ event: ScheduleEvent }> };
  }) => <div>{events.map((event) => <EventCard key={event.id} event={event} />)}</div>,
}));

describe("Carregamento da Agenda", () => {
  it.each([
    { mobile: false, layoutClass: "grid-cols-7" },
    { mobile: true, layoutClass: "max-w-52" },
  ])("exibe o skeleton da visão inicial com mobile=$mobile", ({ mobile, layoutClass }) => {
    vi.mocked(useIsMobile).mockReturnValue(mobile);

    const html = renderToStaticMarkup(
      <VenueScheduleView
        localizer={{} as Parameters<typeof VenueScheduleView>[0]["localizer"]}
        events={[]}
        loading
        error={null}
        hasInvalidEvents={false}
        onRetry={() => {}}
      />
    );

    expect(html).toContain(layoutClass);
    expect(html).toContain("animate-pulse");
    expect(html).toContain("Carregando agenda");
    expect(html).not.toContain("Nenhum compromisso neste mês");
  });
});

const localizer = dateFnsLocalizer({ format, getDay, parse, startOfWeek, locales: { "pt-BR": ptBR } });

function agendaWithAssignment(mobile: boolean, confirmed: boolean) {
  vi.mocked(useIsMobile).mockReturnValue(mobile);
  const today = new Date();
  const events = [6, 7].map((day) => toScheduleEvent({
    id: `date-${day}`,
    proposalId: "same-proposal",
    venueId: "venue",
    type: DateEventType.EVENT,
    title: day === 6 ? "Primeira data" : "Segunda data",
    startDate: new Date(Date.UTC(today.getFullYear(), today.getMonth(), day, 15)).toISOString(),
    endDate: new Date(Date.UTC(today.getFullYear(), today.getMonth(), day, 18)).toISOString(),
    myConfirmedServices: day === 7 && confirmed ? [{ serviceId: "reception", name: "Recepcionista" }] : [],
  } as DateEvent)!);
  return renderToStaticMarkup(
    <VenueScheduleView localizer={localizer} events={events} loading={false} error={null}
      hasInvalidEvents={false} onRetry={() => {}} />,
  );
}

describe("Escala pessoal na Agenda", () => {
  it.each([false, true])("destaca só a data confirmada na visualização mobile=%s", (mobile) => {
    const html = agendaWithAssignment(mobile, true);
    const cards: string[] = html.match(/<button[^>]*>(?:(?!<\/button>)[\s\S])*<\/button>/g) ?? [];
    const first = cards.find((card) => card.includes("Primeira data"));
    const second = cards.find((card) => card.includes("Segunda data"));
    expect(first).toBeDefined();
    expect(first).not.toContain("Você está escalado");
    expect(second).toContain("Você está escalado · Recepcionista");
    if (!mobile) expect(second).toMatch(/aria-label="[^"]*Você está escalado · Recepcionista/);
    expect(agendaWithAssignment(mobile, false)).not.toContain("Você está escalado");
  });
});
