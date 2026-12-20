import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar } from "lucide-react";
import { wallClockDateTimeBr } from "@/lib/wall-clock-datetime";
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

function selectedCountLabel(count: number) {
  if (count === 0) return "Nenhuma selecionada";
  if (count === 1) return "1 selecionada";
  return `${count} selecionadas`;
}

function personMatches(name: string, query: string) {
  const needle = query.trim().toLocaleLowerCase("pt-BR");
  if (!needle) return true;
  return name.toLocaleLowerCase("pt-BR").includes(needle);
}

function TypePill({ type }: { type: string | null }) {
  if (type === "TEAM_MEMBER") {
    return <span className="inline-block shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">Equipe</span>;
  }
  if (type === "SUPPLIER") {
    return <span className="inline-block shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Parceiro</span>;
  }
  return null;
}

function PersonRow({ contact, selected, canEdit, onToggle }: {
  contact: PreparationContact;
  selected: boolean;
  canEdit: boolean;
  onToggle: () => void;
}) {
  return <div
    className={cn(
      "flex min-h-11 items-center gap-3 rounded-xl px-3",
      canEdit && "cursor-pointer hover:bg-accent",
      selected && "bg-violet-50 hover:bg-violet-100",
    )}
    onClick={() => { if (canEdit) onToggle(); }}
  >
    <Checkbox
      checked={selected}
      disabled={!canEdit}
      aria-label={contact.name}
      onClick={(event) => event.stopPropagation()}
      onCheckedChange={() => { if (canEdit) onToggle(); }}
    />
    <span className="min-w-0 flex-1 truncate text-sm font-medium">{contact.name}</span>
    <TypePill type={contact.type} />
  </div>;
}

function PersonGroups({ people, selected, canEdit, onToggle }: {
  people: PreparationContact[];
  selected: string[];
  canEdit: boolean;
  onToggle: (contactId: string) => void;
}) {
  const team = people.filter((person) => person.type === "TEAM_MEMBER");
  const partners = people.filter((person) => person.type === "SUPPLIER");
  const others = people.filter((person) => person.type !== "TEAM_MEMBER" && person.type !== "SUPPLIER");
  const mixed = team.length > 0 && partners.length > 0;
  const blocks = mixed
    ? [
      { key: "team", label: "Equipe", people: team },
      { key: "partners", label: "Parceiros", people: partners },
      ...(others.length ? [{ key: "others", label: "Contatos", people: others }] : []),
    ]
    : [{ key: "all", label: "", people }];
  return <div className="max-h-96 space-y-4 overflow-y-auto">
    {blocks.map((block) => <div key={block.key} className="space-y-1">
      {block.label && <p className="px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{block.label}</p>}
      {block.people.map((person) => <PersonRow
        key={person.id}
        contact={person}
        selected={selected.includes(person.id)}
        canEdit={canEdit}
        onToggle={() => onToggle(person.id)}
      />)}
    </div>)}
  </div>;
}

function PreparationDateCard({ date, contacts, selected, canEdit, confirmAlone, onToggle, onSave, onConfirm, focused }: {
  date: PreparationServiceView["dates"][number];
  contacts: PreparationContact[];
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
  return <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-2">
        <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <h3 ref={heading} tabIndex={focused ? -1 : undefined} className="scroll-mt-6 text-sm font-medium leading-5">{wallClockDateTimeBr(date.startDate)} até {wallClockDateTimeBr(date.endDate)}</h3>
      </div>
      <Badge variant="outline" className={date.confirmed
        ? "w-fit shrink-0 border-emerald-200 bg-emerald-50 text-emerald-800"
        : "w-fit shrink-0 border-amber-200 bg-amber-50 text-amber-800"}>
        {date.confirmed ? "Confirmada" : "Pendente"}
      </Badge>
    </div>
    <div className="mt-4">
      <SearchInput
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Buscar pessoa"
        aria-label="Buscar pessoa"
      />
    </div>
    <p className="mt-3 text-sm text-muted-foreground">{selectedCountLabel(selected.length)}</p>
    <div className="mt-2">
      {contacts.length === 0 ? <p className="px-3 py-6 text-sm text-muted-foreground">Nenhuma pessoa cadastrada para esta escala.</p>
        : visible.length === 0 ? <div className="rounded-xl border border-dashed px-4 py-6 text-center">
          <p className="text-sm font-medium">Nenhuma pessoa encontrada</p>
          <Button type="button" variant="link" onClick={() => setQuery("")}>Limpar busca</Button>
        </div>
        : <PersonGroups people={visible} selected={selected} canEdit={canEdit} onToggle={onToggle} />}
    </div>
    {canEdit && <div className="mt-4 flex flex-wrap gap-2">
      <Button type="button" variant="outline" onClick={onSave}>Salvar</Button>
      {confirmAlone && <Button type="button" onClick={onConfirm}>Confirmar equipe</Button>}
    </div>}
  </section>;
}

export function PreparationDetailBody({ service, drafts, contacts, canEdit, conflict, onToggle, onSave, onConfirmGroup, focusedDateId }: {
  service: PreparationServiceView;
  drafts: Record<string, string[]>;
  contacts: PreparationContact[];
  canEdit: boolean;
  canCreate: boolean;
  conflict: string | null;
  onToggle: (dateEventId: string, contactId: string) => void;
  onSave: (dateEventId: string) => void;
  onConfirmGroup: (dateEventIds: string[], contactIds: string[]) => void;
  onCreate: () => void;
  focusedDateId?: string;
}) {
  if (!service.dates.length) {
    return <div className="space-y-4">
      {conflict && <Alert variant="destructive"><AlertDescription>{conflict}</AlertDescription></Alert>}
      <EmptyState title="Não há data operacional." description="A equipe aparece aqui quando o evento tiver uma data operacional." />
    </div>;
  }
  const dated = service.dates.map((date) => ({
    dateEventId: date.dateEventId,
    label: wallClockDateTimeBr(date.startDate),
    contactIds: drafts[date.dateEventId] ?? [],
  }));
  const groups = datesWithSameTeam(dated);
  const groupedIds = new Set(groups.flatMap((group) => group.dateEventIds));
  const phrase = confirmationPhrase(service.confirmedDates, service.applicableDates);
  return <div className="space-y-4">
    <h2 className="text-lg font-semibold tracking-tight text-foreground">Quem vai fazer este serviço?</h2>
    {conflict && <Alert variant="destructive"><AlertDescription>{conflict}</AlertDescription></Alert>}
    {phrase && <p className="text-sm text-muted-foreground">{phrase}</p>}
    {service.dates.map((date) => {
      const selected = drafts[date.dateEventId] ?? [];
      return <PreparationDateCard
        key={date.dateEventId}
        date={date}
        focused={focusedDateId === date.dateEventId}
        contacts={contacts}
        selected={selected}
        canEdit={canEdit}
        confirmAlone={selected.length > 0 && !groupedIds.has(date.dateEventId)}
        onToggle={(contactId) => onToggle(date.dateEventId, contactId)}
        onSave={() => onSave(date.dateEventId)}
        onConfirm={() => onConfirmGroup([date.dateEventId], selected)}
      />;
    })}
    {canEdit && groups.map((group) => <div key={group.dateEventIds.join("-")} className="flex flex-col gap-3 rounded-2xl border bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">A mesma equipe está nestas datas.</p>
      <Button type="button" className="shrink-0" onClick={() => onConfirmGroup(group.dateEventIds, drafts[group.dateEventIds[0]] ?? [])}>
        Confirmar equipe: {group.label}
      </Button>
    </div>)}
  </div>;
}
