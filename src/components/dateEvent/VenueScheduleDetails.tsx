import { parsePhoneNumberFromString } from "libphonenumber-js";
import { CalendarDays, ClipboardList, ExternalLink, MessageCircle, Pencil, TriangleAlert, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { EVENT_CATEGORY_OPTIONS } from "@/lib/event-category";
import { scheduleAssignmentLabel, scheduleDayKey, scheduleEditLabel, type ScheduleEvent } from "@/lib/venue-schedule";
import { wallClockDateBr, wallClockTime } from "@/lib/wall-clock-datetime";
import { DateEventType } from "@/types/dateEvent";
import { Permissions } from "@/types/permissions";
import { eventPendencyCopy, eventPendencyId, pendencyCountLabel, type EventPendency } from "@/lib/event-pendencies";

export function VenueScheduleDetails({ event, permissions = [], onEdit, pendencies = [], includeEventDate = false }: {
  event: ScheduleEvent;
  permissions?: readonly string[];
  onEdit?: () => void;
  pendencies?: EventPendency[];
  includeEventDate?: boolean;
}) {
  const { resource, start, end } = event;
  const { proposalId, proposal } = resource;
  const visit = resource.type === DateEventType.VISIT;
  const canView = permissions.includes(Permissions.VIEW_PROPOSAL_INFO);
  const canMessage = visit && permissions.includes(Permissions.SEND_PROPOSAL_TEXT);
  const canViewPersonalInfo = canView && permissions.includes(Permissions.VIEW_PROPOSAL_PERSONAL_INFO);
  const client = visit
    ? proposal?.completeClientName?.trim()
    : proposal?.completeCompanyName?.trim() || proposal?.completeClientName?.trim();
  const category = canView && EVENT_CATEGORY_OPTIONS.find(({ value }) => value === proposal?.eventCategory)?.label;
  const guestCount = proposal?.guestNumber;
  const phone = proposal?.whatsapp?.trim();
  const whatsapp = canMessage && phone ? parsePhoneNumberFromString(phone, { defaultCountry: "BR", extract: false }) : undefined;
  const proposalPath = proposalId && proposal ? `/proposal/${proposalId}` : undefined;
  const eventPath = proposalPath && includeEventDate && !visit ? `${proposalPath}?dateEventId=${encodeURIComponent(resource.id)}` : proposalPath;
  const editProposal = permissions.includes(Permissions.EDIT_VENUE_INFO) ||
    permissions.includes(Permissions.EDIT_VENUE_PROPOSALS);
  const editDate = proposalId
    ? proposal?.canReschedule && permissions.includes(Permissions.VIEW_PROPOSAL_DATES) && permissions.includes(Permissions.EDIT_PROPOSAL_DATES)
    : permissions.includes(Permissions.EDIT_VENUE_CALENDAR);
  const budgetLabel = visit && canView && (proposal?.publicCode || (canViewPersonalInfo && (proposal?.completeCompanyName?.trim() || client)));
  const notes = canView && proposal?.description?.trim();
  const assignment = scheduleAssignmentLabel(resource);

  return (
    <div className="min-w-0 space-y-4 border-t pt-4">
      {assignment && <p className="break-words rounded-md border border-primary/30 bg-primary/5 p-3 text-sm font-semibold text-primary">
        {assignment}
      </p>}
      <dl className="grid grid-cols-2 gap-3 text-sm [&_dd]:break-words [&_dd]:font-medium [&_dt]:text-muted-foreground">
        <div>
          <dt>Data</dt>
          <dd>{wallClockDateBr(resource.startDate)}{scheduleDayKey(start) !== scheduleDayKey(end) && ` a ${wallClockDateBr(resource.endDate)}`}</dd>
        </div>
        <div>
          <dt>Horário</dt>
          <dd>{wallClockTime(resource.startDate)} – {wallClockTime(resource.endDate)}</dd>
        </div>
        {canViewPersonalInfo && client && <div className={visit ? "col-span-2" : undefined}><dt>{visit ? "Visitante" : "Cliente"}</dt><dd>{client}</dd></div>}
        {!visit && category && <div><dt>Categoria</dt><dd>{category}</dd></div>}
        {!visit && canView && typeof proposal?.approved === "boolean" && <div><dt>Status do orçamento</dt><dd>{proposal.approved ? "Fechado" : "Aberto"}</dd></div>}
        {!visit && guestCount != null && <div><dt>Convidados previstos</dt><dd>{guestCount}</dd></div>}
        {visit && canViewPersonalInfo && phone && <div><dt>WhatsApp</dt><dd>{phone}</dd></div>}
        {visit && canViewPersonalInfo && proposal?.email?.trim() && <div className="col-span-2"><dt>E-mail</dt><dd>{proposal.email}</dd></div>}
        {budgetLabel && <div className="col-span-2"><dt>Orçamento vinculado</dt><dd>{budgetLabel}</dd></div>}
      </dl>
      {notes && (
        <dl className="space-y-1 border-t pt-3 text-sm">
          <dt className="text-muted-foreground">{visit ? "Observações do orçamento" : "Observações"}</dt>
          <dd className="whitespace-pre-wrap break-words">{notes}</dd>
        </dl>
      )}
      {pendencies.length > 0 && <section className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        <h4 className="flex items-center gap-2 font-semibold"><TriangleAlert className="size-4" aria-hidden="true" />{pendencyCountLabel(pendencies.length)}</h4>
        <ul className="space-y-1 break-words">{pendencies.map(item => {
          const copy = eventPendencyCopy(item);
          return <li key={eventPendencyId(item)}>{copy.short}{copy.detail && <small className="block">{copy.detail}</small>}</li>;
        })}</ul>
      </section>}
      <div className="grid grid-cols-1 gap-2 empty:hidden [&>*]:min-h-11 md:[&>*]:min-h-9" aria-label="Atalhos do compromisso" role="group">
        {proposalPath && !visit && permissions.includes(Permissions.VIEW_PROPOSAL_ATTENDANCE_LIST) && (
          <Button asChild size="sm"><Link to={`${proposalPath}/attendance-list`}><Users aria-hidden />Lista de convidados</Link></Button>
        )}
        {eventPath && canView && (
          <Button asChild variant="outline" size="sm"><Link to={eventPath}><ExternalLink aria-hidden />{visit ? "Ver orçamento" : "Ver evento"}</Link></Button>
        )}
        {proposalPath && !visit && editProposal && (
          <Button asChild variant="outline" size="sm"><Link to={`${proposalPath}/edit`}><Pencil aria-hidden />Editar evento</Link></Button>
        )}
        {proposalPath && !visit && permissions.includes(Permissions.VIEW_PROPOSAL_SCHEDULE) && (
          <Button asChild variant="outline" size="sm"><Link to={`${proposalPath}/schedule`}><ClipboardList aria-hidden />Programação</Link></Button>
        )}
        {onEdit && editDate && (
          <Button variant="outline" size="sm" onClick={onEdit}>
            <CalendarDays aria-hidden />{scheduleEditLabel(resource)}
          </Button>
        )}
        {whatsapp?.isValid() && (
          <Button asChild variant="outline" size="sm">
            <a href={`https://wa.me/${whatsapp.number.slice(1)}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />WhatsApp</a>
          </Button>
        )}
      </div>
    </div>
  );
}
