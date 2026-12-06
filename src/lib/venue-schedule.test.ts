import { describe, expect, it } from "vitest";
import {
  groupScheduleMonth, scheduleDayKey, scheduleTimeRange, scheduleType, toScheduleEvent,
} from "@/lib/venue-schedule";
import { DateEventType, type DateEvent } from "@/types/dateEvent";

function event(id: string, startDate: string, endDate: string, type = DateEventType.EVENT) {
  const parsed = toScheduleEvent({ id, title: id, startDate, endDate, type } as DateEvent);
  if (!parsed) throw new Error("Invalid test fixture");
  return parsed;
}

describe("Agenda do espaço", () => {
  it("preserva horários literais e ordena os itens do dia", () => {
    const late = event("Evento", "2026-12-05T18:00:00Z", "2026-12-05T22:00:00Z");
    const early = event("Visita", "2026-12-05T10:00:00Z", "2026-12-05T12:00:00Z", DateEventType.VISIT);
    const [group] = groupScheduleMonth([late, early], new Date(2026, 11, 5));
    expect(group.events.map((item) => item.id)).toEqual(["Visita", "Evento"]);
    expect(scheduleTimeRange(early, group.date)).toBe("10:00 – 12:00");
    expect(scheduleType(early.resource)).toBe("VISIT");
  });

  it("recorta pernoites no mês escolhido e exclui o dia final à meia-noite", () => {
    const overnight = event("Pernoite", "2026-12-31T21:00:00Z", "2027-01-03T00:00:00Z", DateEventType.OVERNIGHT);
    const december = groupScheduleMonth([overnight], new Date(2026, 11, 1));
    const january = groupScheduleMonth([overnight], new Date(2027, 0, 1));
    expect(december.map((group) => scheduleDayKey(group.date))).toEqual(["2026-12-31"]);
    expect(january.map((group) => scheduleDayKey(group.date))).toEqual(["2027-01-01", "2027-01-02"]);
    expect(scheduleTimeRange(overnight, december[0].date)).toBe("21:00 – 24:00");
    expect(scheduleTimeRange(overnight, january[0].date)).toBe("00:00 – 24:00");
    expect(scheduleType(overnight.resource)).toBe("OTHER");
  });

  it("mantém compromissos pontuais à meia-noite e ignora intervalos invertidos", () => {
    const instant = event("Pontual", "2027-01-04T00:00:00Z", "2027-01-04T00:00:00Z");
    expect(groupScheduleMonth([instant], new Date(2027, 0, 1))).toHaveLength(1);
    expect(toScheduleEvent({ ...instant.resource, endDate: "2027-01-03T23:00:00Z" })).toBeUndefined();
  });
});
