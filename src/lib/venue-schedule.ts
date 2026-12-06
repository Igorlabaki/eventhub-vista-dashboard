import { addDays, addMonths, format, startOfDay, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DateEventType, type DateEvent } from "@/types/dateEvent";
import { wallClockTime, wallClockToCalendarDate } from "@/lib/wall-clock-datetime";

export type ScheduleEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: DateEvent;
};

export const scheduleTypes = {
  EVENT: { label: "Evento", tone: "bg-blue-100 text-blue-950" },
  VISIT: { label: "Visita", tone: "bg-green-100 text-green-950" },
  OTHER: { label: "Outros", tone: "bg-muted text-foreground" },
};

export function scheduleType(event: DateEvent) {
  if (event.type === DateEventType.EVENT || event.type === DateEventType.VISIT) {
    return event.type;
  }
  return DateEventType.OTHER;
}

export function toScheduleEvent(event: DateEvent): ScheduleEvent | undefined {
  if (!event.startDate || !event.endDate) return undefined;
  const start = wallClockToCalendarDate(event.startDate);
  const end = wallClockToCalendarDate(event.endDate);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || end < start) return undefined;
  return { id: event.id, title: event.title, start, end, resource: event };
}

export function scheduleDayKey(date: Date) {
  return format(date, "yyyy-MM-dd");
}

export function scheduleDayLabel(date: Date) {
  return format(date, "EEEE, d 'de' MMMM", { locale: ptBR });
}

export function scheduleTimeRange(event: ScheduleEvent, day: Date) {
  const nextDay = addDays(day, 1);
  const start = event.start < day ? "00:00" : wallClockTime(event.resource.startDate);
  const end = event.end >= nextDay ? "24:00" : wallClockTime(event.resource.endDate);
  return `${start} – ${end}`;
}

export function groupScheduleMonth(events: ScheduleEvent[], date: Date) {
  const firstDay = startOfMonth(date);
  const nextMonth = addMonths(firstDay, 1);
  const days = new Map<string, { date: Date; events: ScheduleEvent[] }>();
  const sorted = [...events].sort((a, b) => +a.start - +b.start || a.title.localeCompare(b.title, "pt-BR"));

  for (const event of sorted) {
    let day = event.start < firstDay ? firstDay : startOfDay(event.start);
    while (day < nextMonth && (day < event.end || day.getTime() === +event.start)) {
      const key = scheduleDayKey(day);
      const group = days.get(key) ?? { date: day, events: [] };
      group.events.push(event);
      days.set(key, group);
      day = addDays(day, 1);
    }
  }

  return [...days.values()].sort((a, b) => +a.date - +b.date);
}
