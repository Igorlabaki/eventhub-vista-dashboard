import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { addMonths, format, isSameMonth, isToday, parseISO, startOfDay, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, type dateFnsLocalizer } from "react-big-calendar";
import { CalendarDays, ChevronLeft, ChevronRight, HelpCircle, TriangleAlert, X } from "lucide-react";
import { VenueScheduleDetails } from "@/components/dateEvent/VenueScheduleDetails";
import { ScheduleOpportunitiesPanel } from "./ScheduleOpportunitiesPanel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { wallClockTime } from "@/lib/wall-clock-datetime";
import {
  adjacentScheduleDay, groupScheduleMonth, scheduleAssignmentLabel, scheduleDayKey, scheduleDayLabel, scheduleTimeRange, scheduleType,
  scheduleTypes, createOpportunitySelection, type ScheduleEvent, type OpportunitySelection,
} from "@/lib/venue-schedule";
import type { DateEvent } from "@/types/dateEvent";
import { eventPendencyCopy, isPendencyAccessError, pendencyCountLabel, useEventPendencies, type EventPendency } from "@/lib/event-pendencies";
import "@/styles/venue-schedule.css";

type ScheduleProps = {
  venueId?: string;
  localizer: ReturnType<typeof dateFnsLocalizer>;
  events: ScheduleEvent[];
  loading: boolean;
  error: string | null;
  hasInvalidEvents: boolean;
  onRetry: () => void;
  permissions?: readonly string[];
  onEdit?: (event: DateEvent) => void;
  opportunities?: {
    userId: string;
    venueId: string;
    selection?: OpportunitySelection;
    revision: number;
    onChange: (value?: OpportunitySelection) => void;
  };
};

type ScheduleMode = "month" | "list";
type ScheduleFilter = "all" | keyof typeof scheduleTypes;

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const saoPauloDay = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Sao_Paulo",
});

const MonthActions = createContext<{
  selectedId?: string;
  pendencies: ReadonlyMap<string, EventPendency[]>;
  selectEvent: (event: ScheduleEvent, trigger: HTMLButtonElement) => void;
  showMore: (day: Date, trigger: HTMLButtonElement) => void;
  canOpenDay: (day: Date) => boolean;
  openDay: (day: Date, trigger?: HTMLElement) => void;
} | null>(null);

function MonthDate({ date, label }: { date: Date; label: string }) {
  const actions = useContext(MonthActions);
  if (actions?.canOpenDay(date)) {
    return <button
      type="button"
      className="venue-schedule-date venue-schedule-free-day"
      data-opportunity-day={scheduleDayKey(date)}
      aria-current={isToday(date) ? "date" : undefined}
      aria-label={`Ver orçamentos para ${scheduleDayLabel(date)}`}
      aria-haspopup="dialog"
      onClick={(event) => { event.stopPropagation(); actions.openDay(date, event.currentTarget); }}
    >{label}</button>;
  }
  return <span className="venue-schedule-date" aria-current={isToday(date) ? "date" : undefined}>{label}</span>;
}

function MonthEvent({ event }: { event: ScheduleEvent }) {
  const actions = useContext(MonthActions);
  const type = scheduleTypes[scheduleType(event.resource)];
  const time = wallClockTime(event.resource.startDate);
  const count = actions?.pendencies.get(event.id)?.length ?? 0;
  const assignment = scheduleAssignmentLabel(event.resource);
  return (
    <button
      type="button"
      className={cn("venue-schedule-event", type.tone)}
      aria-pressed={actions?.selectedId === event.id}
      aria-label={[type.label, time, event.title, assignment, count ? pendencyCountLabel(count) : null].filter(Boolean).join(", ")}
      onClick={(e) => actions?.selectEvent(event, e.currentTarget)}
    >
      <span className="flex items-center gap-0.5">
        <span className="min-w-0 flex-1 truncate font-medium">{time} {event.title}</span>
        {count > 0 && <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-100 px-0.5 font-semibold text-amber-950 dark:bg-amber-900 dark:text-amber-100">
          <TriangleAlert className="size-2.5 sm:size-3" />{count}
        </span>}
      </span>
      <span className={cn("block truncate text-[0.65rem]", assignment && "font-semibold underline decoration-1")}
        title={assignment ?? undefined}>{assignment ?? type.label}</span>
    </button>
  );
}

function MonthShowMore({ count, slotDate }: { count: number; slotDate: Date }) {
  const actions = useContext(MonthActions);
  return (
    <button type="button" className="rbc-show-more" onClick={(e) => actions?.showMore(slotDate, e.currentTarget)}>
      + {count} compromisso{count === 1 ? "" : "s"}
    </button>
  );
}

const monthComponents = { month: { dateHeader: MonthDate }, event: MonthEvent, showMore: MonthShowMore };

function ScheduleSkeleton({ mode }: { mode: ScheduleMode }) {
  const pulse = "motion-reduce:animate-none";

  return (
    <>
      <p role="status" className="sr-only">Carregando agenda…</p>
      {mode === "month" ? (
        <Card className="p-2 sm:p-4" aria-hidden="true">
          <div className="venue-schedule-calendar flex flex-col overflow-hidden rounded-md border">
            <div className="grid grid-cols-7 border-b py-2">
              {weekdays.map((day) => (
                <Skeleton key={day} className={cn("mx-auto h-3 w-1/2 max-w-8", pulse)} />
              ))}
            </div>
            {Array.from({ length: 5 }, (_, week) => (
              <div key={week} className="grid flex-1 grid-cols-7 divide-x border-b last:border-b-0">
                {weekdays.map((day, index) => (
                  <div key={day} className="min-w-0 space-y-2 p-1 sm:p-2">
                    <Skeleton className={cn("ml-auto size-3", pulse)} />
                    {(week + index) % 3 === 0 && <Skeleton className={cn("h-6 w-full", pulse)} />}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card className="space-y-4 p-3" aria-hidden="true">
          {[2, 3, 2].map((count, group) => (
            <div key={group}>
              <Skeleton className={cn("h-9 w-full", pulse)} />
              <div className="divide-y">
                {Array.from({ length: count }, (_, row) => (
                  <div key={row} className="flex items-center justify-between gap-4 px-3 py-3">
                    <div className="min-w-0 flex-1 space-y-2 lg:flex lg:items-center lg:gap-4 lg:space-y-0">
                      <Skeleton className={cn("h-3 w-20 shrink-0", pulse)} />
                      <Skeleton className={cn("h-4 w-3/4 max-w-52", pulse)} />
                    </div>
                    <Skeleton className={cn("h-5 w-14 shrink-0 rounded-full", pulse)} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

function TypeBadge({ event }: { event: ScheduleEvent }) {
  const type = scheduleTypes[scheduleType(event.resource)];
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", type.tone)}>{type.label}</span>;
}

function ScheduleRows({ events, date, selectedId, onSelect, pendencies }: {
  events: ScheduleEvent[];
  date: Date;
  selectedId?: string;
  onSelect: (event: ScheduleEvent, trigger: HTMLButtonElement, day: Date) => void;
  pendencies: ReadonlyMap<string, EventPendency[]>;
}) {
  return (
    <ul className="divide-y divide-border">
      {events.map((event) => {
        const summaries = (pendencies.get(event.id) ?? []).map(item => eventPendencyCopy(item).short);
        const assignment = scheduleAssignmentLabel(event.resource);
        return (
        <li key={event.id}>
          <button
            type="button"
            className={cn(
              "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-md px-3 py-3 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:grid-cols-[7.5rem_minmax(0,1fr)_auto]",
              selectedId === event.id && "bg-primary/10"
            )}
            aria-pressed={selectedId === event.id}
            onClick={(e) => onSelect(event, e.currentTarget, date)}
          >
            <span className="text-xs tabular-nums text-muted-foreground">{scheduleTimeRange(event, date)}</span>
            <span className="col-start-1 row-start-2 min-w-0 break-words font-medium lg:col-start-2 lg:row-start-1">
              {event.title}
              {assignment && <span className="mt-1 block text-xs text-primary">{assignment}</span>}
              {summaries.length > 0 && <span className="mt-1 block text-xs font-normal text-amber-800 dark:text-amber-200">
                <span className="sm:hidden">{summaries[0]}{summaries.length > 1 && ` · +${summaries.length - 1}`}</span>
                <span className="hidden sm:inline">{summaries.slice(0, 3).join(" · ")}{summaries.length > 3 && ` · +${summaries.length - 3}`}</span>
              </span>}
            </span>
            <span className="col-start-2 row-span-2 row-start-1 lg:col-start-3 lg:row-span-1"><TypeBadge event={event} /></span>
          </button>
        </li>
        );
      })}
    </ul>
  );
}

export function VenueScheduleView({
  venueId, localizer, events, loading, error, hasInvalidEvents, onRetry, permissions, onEdit, opportunities,
}: ScheduleProps) {
  const [date, setDate] = useState(() => opportunities?.selection ? parseISO(opportunities.selection.date) : new Date());
  const pendingQuery = useEventPendencies(venueId, { month: format(date, "yyyy-MM") });
  const pendencies = new Map((pendingQuery.isError ? [] : pendingQuery.data?.dates ?? []).map(entry => [entry.dateEventId, entry.items]));
  const [preferredMode, setPreferredMode] = useState<ScheduleMode | undefined>(() => opportunities?.selection ? "month" : undefined);
  const [filter, setFilter] = useState<ScheduleFilter>("all");
  const [selection, setSelection] = useState<{ id: string; day: Date }>();
  const selectedId = selection?.id;
  const [overflowDay, setOverflowDay] = useState<Date>();
  const isMobile = useIsMobile();
  const mode = preferredMode ?? (isMobile ? "list" : "month");
  const month = useRef<HTMLHeadingElement>(null);
  const sheetTitle = useRef<HTMLHeadingElement>(null);
  const detailsScroll = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const todayGroup = useRef<HTMLElement>(null);
  const [goToToday, setGoToToday] = useState(0);

  const filteredEvents = useMemo(
    () => events.filter((event) => filter === "all" || scheduleType(event.resource) === filter),
    [events, filter]
  );
  const groups = useMemo(() => groupScheduleMonth(filteredEvents, date), [filteredEvents, date]);
  const rankingEnabled = Boolean(opportunities);
  const occupiedDays = useMemo(() => {
    if (!rankingEnabled) return new Set<string>();
    const first = startOfMonth(date);
    const next = addMonths(first, 1);
    return new Set(groupScheduleMonth(events.filter(
      ({ start, end }) => end > start && end > first && start < next,
    ), first).map((group) => scheduleDayKey(group.date)));
  }, [events, date, rankingEnabled]);
  const inMonth = new Set(groups.flatMap((group) => group.events.map((event) => event.id)));
  const selected = filteredEvents.find((event) => event.id === selectedId && inMonth.has(event.id));
  const overflow = overflowDay && groupScheduleMonth(filteredEvents, overflowDay)
    .find((group) => scheduleDayKey(group.date) === scheduleDayKey(overflowDay));

  useEffect(() => {
    if (goToToday) todayGroup.current?.scrollIntoView({ block: "nearest" });
  }, [goToToday]);

  // Reconcile selection with the current period, filter and loaded data.
  if (selectedId && !selected && !loading) setSelection(undefined);

  const useSheet = mode === "month" || isMobile;
  const detailOpen = Boolean(selected && useSheet && !loading && !error);
  const saved = opportunities?.selection;
  const ranking = saved && opportunities && (saved.exact && saved.revision === opportunities.revision ? saved
    : createOpportunitySelection(saved.date, opportunities.revision, Boolean(saved.nearby)));
  const rankingOpen = Boolean(ranking && mode === "month" && !loading && !error);
  const sheetOpen = Boolean(detailOpen || overflow || rankingOpen);
  const detailDay = detailOpen && !rankingOpen ? selection?.day : undefined;
  const previous = detailDay && adjacentScheduleDay(filteredEvents, detailDay, -1);
  const next = detailDay && adjacentScheduleDay(filteredEvents, detailDay, 1);
  const today = saoPauloDay.format(new Date());
  const dayButton = (key: string) => grid.current?.querySelector<HTMLElement>(`[data-opportunity-day="${key}"]`);
  const canOpenDay = (day: Date) => Boolean(opportunities && day.getMonth() === date.getMonth()
    && day.getFullYear() === date.getFullYear() && scheduleDayKey(day) >= today && !occupiedDays.has(scheduleDayKey(day)));
  const openDay = (day: Date, button?: HTMLElement) => {
    if (!opportunities || !canOpenDay(day)) return;
    const key = scheduleDayKey(day);
    trigger.current = button ?? dayButton(key) ?? null;
    setSelection(undefined);
    setOverflowDay(undefined);
    if (saved?.date !== key) opportunities.onChange(createOpportunitySelection(key, opportunities.revision));
  };

  useEffect(() => {
    if (detailOpen && overflowDay) sheetTitle.current?.focus();
  }, [detailOpen, overflowDay]);
  const closeDetails = () => {
    setSelection(undefined);
    setOverflowDay(undefined);
    if (saved) opportunities?.onChange();
  };
  const selectEvent = (event: ScheduleEvent, button: HTMLButtonElement, day?: Date) => {
    if (!overflowDay) trigger.current = button;
    const eventDay = day ?? (inMonth.has(event.id) && event.start < startOfMonth(date)
      ? startOfMonth(date) : startOfDay(event.start));
    if (!isSameMonth(date, eventDay)) setDate(eventDay);
    setSelection({ id: event.id, day: eventDay });
  };
  const navigateDetails = (target: typeof next) => {
    if (!target) return;
    if (!isSameMonth(date, target.day)) setDate(target.day);
    setOverflowDay(undefined);
    setSelection({ id: target.event.id, day: target.day });
    detailsScroll.current?.scrollTo({ top: 0 });
  };
  const changeDate = (next: Date) => {
    setDate(next);
    setOverflowDay(undefined);
    if (saved) opportunities?.onChange();
  };
  const showMore = (day: Date, button: HTMLButtonElement) => {
    trigger.current = button;
    setSelection(undefined);
    setOverflowDay(day);
  };
  const monthLabel = format(date, "MMMM 'de' yyyy", { locale: ptBR });

  const details = selected && (
    <div className="space-y-4">
      <TypeBadge event={selected} />
      <VenueScheduleDetails
        event={selected}
        permissions={permissions}
        pendencies={pendencies.get(selected.id)}
        includeEventDate={!!venueId}
        onEdit={onEdit && (() => { closeDetails(); onEdit(selected.resource); })}
      />
    </div>
  );

  return (
    <div className="min-w-0 space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3" role="group" aria-label="Controles da agenda">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" aria-label="Mês anterior" onClick={() => changeDate(addMonths(date, -1))}>
              <ChevronLeft aria-hidden className="size-4" />
            </Button>
            <h2 ref={month} tabIndex={-1} aria-live="polite" className="px-2 text-sm font-semibold capitalize sm:text-base">{monthLabel}</h2>
            <Button variant="outline" size="icon" aria-label="Próximo mês" onClick={() => changeDate(addMonths(date, 1))}>
              <ChevronRight aria-hidden className="size-4" />
            </Button>
          </div>
          <Button variant="outline" onClick={() => {
            changeDate(new Date());
            if (mode === "list") {
              setGoToToday((request) => request + 1);
            }
          }}>Hoje</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={filter} onValueChange={(value: ScheduleFilter) => { setFilter(value); setOverflowDay(undefined); }}>
            <SelectTrigger className="w-auto min-w-36" aria-label="Filtrar por tipo"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              {Object.entries(scheduleTypes).map(([value, type]) => <SelectItem key={value} value={value}>{type.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex gap-1 rounded-lg border p-1" role="group" aria-label="Visualização">
            {(["month", "list"] as const).map((view) => (
              <Button
                key={view} size="sm" variant={mode === view ? "default" : "ghost"} aria-pressed={mode === view}
                onClick={() => {
                  setPreferredMode(view);
                  setOverflowDay(undefined);
                  if (saved) opportunities?.onChange();
                }}
              >{view === "month" ? "Mês" : "Lista"}</Button>
            ))}
          </div>
        </div>
      </Card>
      {pendingQuery.isError && !isPendencyAccessError(pendingQuery.error) && <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 text-sm">
        <p role="status">Não foi possível carregar as pendências da Agenda.</p>
        <Button size="sm" variant="outline" onClick={() => void pendingQuery.refetch()}>Tentar novamente</Button>
      </div>}
      {loading ? (
        <ScheduleSkeleton mode={mode} />
      ) : error ? (
        <Card className="space-y-3 p-4" role="alert">
          <p>Não foi possível carregar os eventos da agenda.</p>
          <Button variant="outline" onClick={onRetry}>Tentar novamente</Button>
        </Card>
      ) : (
        <>
          {hasInvalidEvents && <p role="alert" className="text-sm text-destructive">Alguns eventos com datas inválidas não puderam ser exibidos.</p>}
          {groups.length === 0 && (
            <p role="status" className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
              {filter === "all" ? "Nenhum compromisso neste mês." : "Nenhum resultado para o tipo selecionado."}
            </p>
          )}
          {mode === "month" ? (
            <Card ref={grid} className="min-w-0 p-2 sm:p-4">
              <MonthActions.Provider value={{ selectedId: selected?.id, pendencies, selectEvent, showMore, canOpenDay, openDay }}>
                <Calendar
                  localizer={localizer}
                  culture="pt-BR"
                  className="venue-schedule-calendar"
                  date={date}
                  events={filteredEvents}
                  selected={selected}
                  views={["month"]}
                  defaultView="month"
                  toolbar={false}
                  drilldownView={null}
                  doShowMoreDrillDown={false}
                  selectable={rankingEnabled ? "ignoreEvents" : false}
                  onSelectSlot={({ start, action }) => {
                    if (action === "click") openDay(start);
                  }}
                  onNavigate={changeDate}
                  formats={{ weekdayFormat: (day: Date) => weekdays[day.getDay()] }}
                  components={monthComponents}
                />
              </MonthActions.Provider>
            </Card>
          ) : (
            <div className={cn("grid min-w-0 items-start gap-4", selected && "md:grid-cols-[minmax(0,1fr)_minmax(15rem,18rem)]")}>
              {groups.length > 0 && (
                <Card className="min-w-0 space-y-4 p-3">
                  {groups.map((group) => (
                    <section key={scheduleDayKey(group.date)} ref={isToday(group.date) ? todayGroup : undefined}>
                      <h3 className="rounded-md bg-muted px-3 py-2 text-sm font-semibold capitalize" aria-current={isToday(group.date) ? "date" : undefined}>
                        {scheduleDayLabel(group.date)}
                      </h3>
                      <ScheduleRows events={group.events} date={group.date} selectedId={selectedId} onSelect={selectEvent} pendencies={pendencies} />
                    </section>
                  ))}
                </Card>
              )}
              {selected && !useSheet && (
                <Card className="min-w-0 space-y-4 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words font-semibold">{selected.title}</h3>
                    <Button variant="ghost" size="icon" className="shrink-0" aria-label="Fechar detalhes" onClick={() => {
                      closeDetails();
                      trigger.current?.focus();
                    }}><X aria-hidden className="size-4" /></Button>
                  </div>
                  {details}
                </Card>
              )}
            </div>
          )}
        </>
      )}
      <Sheet open={sheetOpen} onOpenChange={(open) => { if (!open) closeDetails(); }}>
        <SheetContent
          hideClose
          className={cn("w-full motion-reduce:animate-none sm:max-w-md", detailDay
            ? "flex flex-col gap-0 overflow-hidden" : "overflow-y-auto")}
          overlayClassName="motion-reduce:animate-none"
          {...(!rankingOpen && { "aria-describedby": undefined })}
          onKeyDown={(event) => {
            if (!detailDay || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            navigateDetails(event.key === "ArrowLeft" ? previous : next);
          }}
          onOpenAutoFocus={(event) => {
            if (!rankingOpen || !ranking) return;
            trigger.current ??= dayButton(ranking.date) ?? null;
            event.preventDefault();
            sheetTitle.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            const opener = trigger.current ?? (saved && dayButton(saved.date));
            if (opener?.isConnected && opener.getClientRects().length) opener.focus();
            else month.current?.focus();
          }}
        >
          <SheetHeader className="mb-4 shrink-0 flex-row items-start justify-between gap-4 space-y-0 text-left">
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <SheetTitle ref={sheetTitle} tabIndex={-1} className={cn("min-w-0 break-words", !detailOpen && !rankingOpen && "capitalize")}>
                  {rankingOpen ? "Sugestões de orçamentos"
                    : detailOpen ? selected?.title : overflow && scheduleDayLabel(overflow.date)}
                </SheetTitle>
                {rankingOpen && ranking && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" aria-label="Como é calculada a ordem das sugestões?">
                        <HelpCircle aria-hidden className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" align="end" collisionPadding={16} className="max-w-72 space-y-2 px-3 py-2">
                      <p>Orçamentos sem pendências de valor, horário ou composição aparecem primeiro. Dentro de cada grupo, a maior pontuação vem primeiro.</p>
                      <ul className="list-disc space-y-1 pl-4">
                        <li>Visita nos últimos 60 dias vale 45 pontos. Visita mais antiga vale 20. Se o cliente já conhece o espaço e o pedido não tem visita registrada, vale 10.</li>
                        <li>Pedidos feitos há até 21, 45 ou 60 dias valem 30, 20 ou 10 pontos, respectivamente.</li>
                        <li>Para pedidos do dia selecionado, orçamentos a partir do mínimo que ficam até 1,5 vez o valor de referência da data valem 20 pontos. Até 2 vezes, valem 14. Acima disso, valem 8.</li>
                        <li>Em espaços com esse critério, eventos corporativos de até 60 convidados ganham 5 pontos.</li>
                      </ul>
                      <p>No empate, vêm primeiro os pedidos de data mais próxima e, depois, os mais recentes.</p>
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
              {rankingOpen && ranking && (
                <SheetDescription className="mt-1">
                  Pedidos de orçamento em aberto para {format(parseISO(ranking.date), "dd/MM")}.
                </SheetDescription>
              )}
            </div>
            <SheetClose asChild>
              <Button variant="ghost" size="icon" aria-label="Fechar painel" className="shrink-0"><X aria-hidden className="size-4" /></Button>
            </SheetClose>
          </SheetHeader>
          {rankingOpen && opportunities && ranking ? (
            <ScheduleOpportunitiesPanel userId={opportunities.userId} venueId={opportunities.venueId}
              selection={ranking} onChange={opportunities.onChange} />
          ) : detailDay ? (
            <>
              <div ref={detailsScroll} className="-mx-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4">
                {details}
              </div>
              <footer className="flex shrink-0 items-center justify-between gap-3 border-t pt-4" aria-label="Navegação entre datas da agenda">
                <Button type="button" variant="outline" size="icon" aria-label="Data marcada anterior"
                  aria-keyshortcuts="ArrowLeft" aria-disabled={!previous}
                  className="shrink-0 aria-disabled:opacity-50" onClick={() => navigateDetails(previous)}>
                  <ChevronLeft aria-hidden className="size-4" />
                </Button>
                <span className="text-sm tabular-nums text-muted-foreground" aria-live="polite" aria-atomic="true">
                  <span className="sr-only">{selected?.title}, </span>{format(detailDay, "dd/MM/yyyy")}
                </span>
                <Button type="button" variant="outline" size="icon" aria-label="Próxima data marcada"
                  aria-keyshortcuts="ArrowRight" aria-disabled={!next}
                  className="shrink-0 aria-disabled:opacity-50" onClick={() => navigateDetails(next)}>
                  <ChevronRight aria-hidden className="size-4" />
                </Button>
              </footer>
            </>
          ) : overflow && <ScheduleRows events={overflow.events} date={overflow.date} onSelect={selectEvent} pendencies={pendencies} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}
