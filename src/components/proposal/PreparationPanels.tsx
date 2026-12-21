import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Calendar } from "lucide-react";
import { wallClockDateIso, wallClockDateTimeBr, wallClockTime } from "@/lib/wall-clock-datetime";
import { confirmationPhrase, datesWithSameTeam } from "@/lib/event-preparation-nav";
import type { PreparationServiceView, PreparationView } from "@/services/event-preparation.service";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import { cn } from "@/lib/utils";

export function PreparationGeneral({ proposalId, approved, view }: {
  proposalId: string;
  approved: boolean;
  view: PreparationView | null;
}) {
  if (!approved) {
    return <p>Disponível quando o orçamento virar evento</p>;
  }
  const services = view?.services ?? [];
  if (view?.reason === "no-operational-date") {
    return <p>Não há data operacional.</p>;
  }
  if (!services.length) return <p>Nenhum serviço incluído.</p>;
  return <ul className="space-y-3">
    {services.map((service) => {
      const phrase = confirmationPhrase(service.confirmedDates, service.applicableDates);
      return <li key={service.serviceId}>
        <Link to={`/proposal/${proposalId}/preparacao/${service.serviceId}`}>{service.name}</Link>
        {phrase && <p>{phrase}</p>}
        {service.pending && <span data-preparation-pending="true" className="sr-only">pendente</span>}
      </li>;
    })}
  </ul>;
}

type PreparationContact = { id: string; name: string; type: string | null };

const preparationDateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "UTC",
});

function selectedCountLabel(count: number) {
  return count === 1 ? "1 selecionado" : `${count} selecionados`;
}

function personMatches(name: string, query: string) {
  const needle = query.trim().toLocaleLowerCase("pt-BR");
  if (!needle) return true;
  return name.toLocaleLowerCase("pt-BR").includes(needle);
}

function PersonRow({ contact, selected, canEdit, onToggle }: {
  contact: PreparationContact;
  selected: boolean;
  canEdit: boolean;
  onToggle: () => void;
}) {
  const initials = contact.name.trim().split(/\s+/).slice(0, 2)
    .map((word) => word.charAt(0)).join("").toLocaleUpperCase("pt-BR");

  return <li>
    <label className={cn(
      "flex min-h-12 items-center gap-3 rounded-md px-2 py-1.5 sm:px-3",
      canEdit && "cursor-pointer hover:bg-accent",
      selected && "bg-primary/10",
    )}>
      <Checkbox checked={selected} disabled={!canEdit} onCheckedChange={onToggle} />
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-foreground">
        {initials}
      </span>
      <span className="min-w-0 break-words text-sm font-medium">{contact.name}</span>
    </label>
  </li>;
}

function PersonGroups({ people, selected, canEdit, onToggle }: {
  people: PreparationContact[];
  selected: string[];
  canEdit: boolean;
  onToggle: (contactId: string) => void;
}) {
  const groups = [
    { label: "Equipe", people: people.filter((person) => person.type === "TEAM_MEMBER") },
    { label: "Parceiros", people: people.filter((person) => person.type === "SUPPLIER") },
    { label: "Contatos", people: people.filter((person) => person.type !== "TEAM_MEMBER" && person.type !== "SUPPLIER") },
  ];
  return <div className="max-h-96 space-y-4 overflow-y-auto p-1">
    {groups.filter((group) => group.people.length > 0).map((group) => <div key={group.label}>
      <h5 className="mb-1 text-sm font-medium text-muted-foreground">{group.label}</h5>
      <ul className="divide-y divide-border/70">
        {group.people.map((person) => <PersonRow
          key={person.id}
          contact={person}
          selected={selected.includes(person.id)}
          canEdit={canEdit}
          onToggle={() => onToggle(person.id)}
        />)}
      </ul>
    </div>)}
  </div>;
}

function PreparationDateCard({ date, contacts, contactsStatus, selected, canEdit, confirmAlone, onToggle, onSave, onConfirm, focused }: {
  date: PreparationServiceView["dates"][number];
  contacts: PreparationContact[];
  contactsStatus?: ReactNode;
  selected: string[];
  canEdit: boolean;
  confirmAlone: boolean;
  onToggle: (contactId: string) => void;
  onSave: () => void;
  onConfirm: () => void;
  focused?: boolean;
}) {
  const [query, setQuery] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focused) heading.current?.focus();
  }, [focused]);
  const visible = contacts.filter((contact) => personMatches(contact.name, query));
  const startDay = wallClockDateIso(date.startDate);
  const endDay = wallClockDateIso(date.endDate);
  const dateLabel = preparationDateFormat.format(new Date(startDay));
  const interval = startDay === endDay
    ? `${wallClockTime(date.startDate)} às ${wallClockTime(date.endDate)}`
    : `${wallClockTime(date.startDate)} até ${wallClockDateTimeBr(date.endDate)}`;

  return <section className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b pb-4 sm:pb-5">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:size-12">
          <Calendar className="size-5 sm:size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 ref={heading} tabIndex={focused ? -1 : undefined} className="scroll-mt-6 font-semibold sm:text-lg">{dateLabel}</h3>
          <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">{interval}</p>
        </div>
      </div>
      <Badge variant="outline" className={date.confirmed
        ? "w-fit shrink-0 border-emerald-200 bg-emerald-50 text-emerald-800"
        : "w-fit shrink-0 border-amber-200 bg-amber-50 text-amber-800"}>
        {date.confirmed ? "Confirmada" : "Pendente"}
      </Badge>
    </div>
    <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h4 className="font-semibold">Selecionar responsáveis</h4>
      <p role="status" className="text-sm text-muted-foreground">{selectedCountLabel(selected.length)}</p>
    </div>
    <div className="mt-3">
      <SearchInput
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Buscar pessoa"
        aria-label="Buscar pessoa"
      />
    </div>
    <div className="mt-3">
      {contacts.length === 0 ? contactsStatus ?? <p className="py-5 text-sm text-muted-foreground">Nenhuma pessoa cadastrada para esta escala.</p>
        : visible.length === 0 ? <div className="rounded-xl border border-dashed px-4 py-6 text-center">
          <p className="text-sm font-medium">Nenhuma pessoa encontrada</p>
          <Button type="button" variant="link" onClick={() => setQuery("")}>Limpar busca</Button>
        </div>
        : <PersonGroups people={visible} selected={selected} canEdit={canEdit} onToggle={onToggle} />}
    </div>
    {canEdit && <div className="mt-4 flex flex-wrap gap-2 border-t pt-4 sm:justify-end">
      <Button type="button" variant="outline" onClick={onSave}>Salvar</Button>
      {confirmAlone && <Button type="button" onClick={onConfirm}>Confirmar equipe</Button>}
    </div>}
  </section>;
}

export function PreparationDetailBody({ service, drafts, contacts, contactsStatus, canEdit, conflict, onToggle, onSave, onConfirmGroup, focusedDateId, headerAction }: {
  service: PreparationServiceView;
  drafts: Record<string, string[]>;
  contacts: PreparationContact[];
  contactsStatus?: ReactNode;
  canEdit: boolean;
  conflict: string | null;
  onToggle: (dateEventId: string, contactId: string) => void;
  onSave: (dateEventId: string) => void;
  onConfirmGroup: (dateEventIds: string[], contactIds: string[]) => void;
  focusedDateId?: string;
  headerAction?: ReactNode;
}) {
  const dated = service.dates.map((date) => ({
    dateEventId: date.dateEventId,
    label: wallClockDateTimeBr(date.startDate),
    contactIds: drafts[date.dateEventId] ?? [],
  }));
  const groups = datesWithSameTeam(dated);
  const groupedIds = new Set(groups.flatMap((group) => group.dateEventIds));
  const phrase = confirmationPhrase(service.confirmedDates, service.applicableDates);
  return <div className="space-y-4 sm:space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="break-words text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{service.name}</h2>
        <p className="mt-2 font-medium text-foreground sm:text-lg">Quem vai fazer este serviço?</p>
        {phrase && <p className="mt-1 text-sm text-muted-foreground">{phrase}</p>}
      </div>
      {headerAction}
    </div>
    {conflict && <Alert variant="destructive"><AlertDescription>{conflict}</AlertDescription></Alert>}
    {!service.dates.length && <EmptyState title="Não há data operacional." description="A equipe aparece aqui quando o evento tiver uma data operacional." />}
    {service.dates.map((date) => {
      const selected = drafts[date.dateEventId] ?? [];
      return <PreparationDateCard
        key={date.dateEventId}
        date={date}
        focused={focusedDateId === date.dateEventId}
        contacts={contacts}
        contactsStatus={contactsStatus}
        selected={selected}
        canEdit={canEdit}
        confirmAlone={selected.length > 0 && !groupedIds.has(date.dateEventId)}
        onToggle={(contactId) => onToggle(date.dateEventId, contactId)}
        onSave={() => onSave(date.dateEventId)}
        onConfirm={() => onConfirmGroup([date.dateEventId], selected)}
      />;
    })}
    {canEdit && groups.map((group) => <div key={group.dateEventIds.join("-")} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">A mesma equipe está nestas datas.</p>
      <Button type="button" className="h-auto min-h-10 min-w-0 whitespace-normal break-words py-2" onClick={() => onConfirmGroup(group.dateEventIds, drafts[group.dateEventIds[0]] ?? [])}>
        Confirmar equipe: {group.label}
      </Button>
    </div>)}
  </div>;
}
