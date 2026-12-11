import { Link } from "react-router-dom";
import { wallClockDateTimeBr } from "@/lib/wall-clock-datetime";
import { confirmationPhrase, datesWithSameTeam } from "@/lib/event-preparation-nav";
import type { PreparationServiceView, PreparationView } from "@/services/event-preparation.service";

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

export function PreparationDetailBody({ service, drafts, contacts, canEdit, canCreate, conflict, onToggle, onSave, onConfirmGroup, onCreate }: {
  service: PreparationServiceView;
  drafts: Record<string, string[]>;
  contacts: { id: string; name: string; type: string | null }[];
  canEdit: boolean;
  canCreate: boolean;
  conflict: string | null;
  onToggle: (dateEventId: string, contactId: string) => void;
  onSave: (dateEventId: string) => void;
  onConfirmGroup: (dateEventIds: string[], contactIds: string[]) => void;
  onCreate: () => void;
}) {
  if (!service.dates.length) {
    return <div>{conflict && <p role="alert">{conflict}</p>}<p>Não há data operacional.</p></div>;
  }
  const dated = service.dates.map((date) => ({
    dateEventId: date.dateEventId,
    label: wallClockDateTimeBr(date.startDate),
    contactIds: drafts[date.dateEventId] ?? [],
  }));
  const groups = datesWithSameTeam(dated);
  const groupedIds = new Set(groups.flatMap((group) => group.dateEventIds));
  const singles = dated.filter((date) => date.contactIds.length > 0 && !groupedIds.has(date.dateEventId));
  return <div>
    <h1>Quem vai fazer este serviço?</h1>
    {conflict && <p role="alert">{conflict}</p>}
    {service.dates.map((date) => {
      const selected = drafts[date.dateEventId] ?? [];
      return <section key={date.dateEventId}>
        <h2>{wallClockDateTimeBr(date.startDate)} até {wallClockDateTimeBr(date.endDate)}</h2>
        <p>{date.confirmed ? "Confirmada" : "Pendente"}</p>
        <ul>
          {contacts.map((contact) => <li key={contact.id}>
            <label>
              <input type="checkbox" disabled={!canEdit} checked={selected.includes(contact.id)}
                onChange={() => onToggle(date.dateEventId, contact.id)} />
              {contact.name}
            </label>
          </li>)}
        </ul>
        {canEdit && <button type="button" onClick={() => onSave(date.dateEventId)}>Salvar</button>}
      </section>;
    })}
    {canEdit && groups.map((group) => <button key={group.dateEventIds.join("-")} type="button"
      onClick={() => onConfirmGroup(group.dateEventIds, drafts[group.dateEventIds[0]] ?? [])}>
      Confirmar equipe: {group.label}
    </button>)}
    {canEdit && singles.map((date) => (
      <button key={`one-${date.dateEventId}`} type="button" onClick={() => onConfirmGroup([date.dateEventId], date.contactIds)}>
        Confirmar equipe
      </button>
    ))}
    {canCreate && <button type="button" onClick={onCreate}>Cadastrar parceiro</button>}
    {confirmationPhrase(service.confirmedDates, service.applicableDates) && <p>{confirmationPhrase(service.confirmedDates, service.applicableDates)}</p>}
  </div>;
}
