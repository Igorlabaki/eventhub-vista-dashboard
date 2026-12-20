import { useEffect, useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { ContactForm } from "@/components/contact/contact-form";
import { PreparationDetailBody, PreparationGeneral } from "@/components/proposal/PreparationPanels";
import { ServiceRevisionEditor } from "@/components/proposal/ServiceRevisionEditor";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { applyConflictToDrafts, preparationEntryPath } from "@/lib/event-preparation-nav";
import { proposalClientPath } from "@/lib/proposal-public-url";
import { useContactStore } from "@/store/contactStore";
import { PreparationConflictError, useEventPreparationStore } from "@/store/eventPreparationStore";
import { useProposalStore } from "@/store/proposalStore";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { useVenueStore } from "@/store/venueStore";
import { ContactType, type Contact } from "@/types/contact";

function usePreparationProposal(proposalId: string | undefined) {
  const { currentProposal, fetchProposalById } = useProposalStore();
  const load = useEventPreparationStore((state) => state.load);
  const view = useEventPreparationStore((state) => proposalId ? state.byProposal[proposalId] : undefined);
  useEffect(() => {
    if (proposalId && currentProposal?.id !== proposalId) void fetchProposalById(proposalId);
  }, [proposalId, currentProposal?.id, fetchProposalById]);
  useEffect(() => {
    if (proposalId && currentProposal?.approved) void load(proposalId);
  }, [proposalId, currentProposal?.approved, load]);
  return { proposal: currentProposal?.id === proposalId ? currentProposal : null, view: view ?? null };
}

export function EventPreparationPage() {
  const { id } = useParams<{ id: string }>();
  const { proposal, view } = usePreparationProposal(id);
  const { selectedVenue } = useVenueStore();
  if (!id || !proposal || (proposal.approved && !view)) {
    return <DashboardLayout title="Preparação de serviços"><p>Carregando.</p></DashboardLayout>;
  }
  const entry = proposal.approved ? preparationEntryPath(view?.services ?? []) : null;
  if (entry) return <Navigate to={`/proposal/${id}${entry}`} replace />;
  const publicPath = proposalClientPath({
    proposalId: proposal.id,
    publicCode: proposal.publicCode,
    venueName: selectedVenue?.id === proposal.venueId ? selectedVenue.name : undefined,
    clientName: proposal.completeClientName,
  });
  return <DashboardLayout title="Preparação de serviços">
    <PreparationGeneral proposalId={id} approved={proposal.approved} view={view} />
    <ServiceRevisionEditor proposal={proposal} publicPath={publicPath} />
  </DashboardLayout>;
}

export function EventPreparationServicePage() {
  const { id, serviceId } = useParams<{ id: string; serviceId: string }>();
  const [search] = useSearchParams();
  const { proposal, view } = usePreparationProposal(id);
  const service = view?.services.find((item) => item.serviceId === serviceId) ?? null;
  const { contacts, fetchContacts, createContact } = useContactStore();
  const permissions = useUserVenuePermissionStore((state) => state.currentUserVenuePermission?.permissions ?? "");
  const save = useEventPreparationStore((state) => state.save);
  const confirm = useEventPreparationStore((state) => state.confirm);
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [signature, setSignature] = useState("");
  const [conflict, setConflict] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const { selectedVenue } = useVenueStore();
  const canEdit = permissions.includes("EDIT_VENUE_PROPOSALS");
  const canCreate = permissions.includes("EDIT_VENUE_CONTACTS");

  useEffect(() => {
    if (proposal?.venueId) void fetchContacts({ venueId: proposal.venueId });
  }, [proposal?.venueId, fetchContacts]);

  useEffect(() => {
    if (!service) return;
    const next = service.dates.map((date) => `${date.dateEventId}:${date.version}:${date.contactIds.join(",")}`).join("|");
    if (next === signature) return;
    setSignature(next);
    setDrafts(Object.fromEntries(service.dates.map((date) => [date.dateEventId, date.contactIds])));
  }, [service, signature]);

  if (!id || !serviceId || !proposal || !service) {
    return <DashboardLayout title="Preparação de serviços"><p>Carregando.</p></DashboardLayout>;
  }

  const team = contacts.filter((contact) => contact.type === ContactType.TEAM_MEMBER || contact.type === ContactType.SUPPLIER);

  const publicPath = proposalClientPath({
    proposalId: proposal.id,
    publicCode: proposal.publicCode,
    venueName: selectedVenue?.id === proposal.venueId ? selectedVenue.name : undefined,
    clientName: proposal.completeClientName,
  });

  return <DashboardLayout title={service.name}>
    {canCreate && <div className="mb-4 flex justify-end">
      <Button type="button" variant="outline" onClick={() => setCreating(true)}>Cadastrar parceiro</Button>
    </div>}
    <PreparationDetailBody
      service={service}
      focusedDateId={search.get("dateEventId") || undefined}
      drafts={drafts}
      contacts={team.map((contact) => ({ id: contact.id, name: contact.name, type: contact.type ?? null }))}
      canEdit={canEdit}
      canCreate={canCreate}
      conflict={conflict}
      onToggle={(dateEventId, contactId) => {
        setConflict(null);
        setDrafts((current) => {
          const selected = current[dateEventId] ?? [];
          const next = selected.includes(contactId) ? selected.filter((id) => id !== contactId) : [...selected, contactId];
          return { ...current, [dateEventId]: next };
        });
      }}
      onSave={(dateEventId) => { void save(id, serviceId, dateEventId, drafts[dateEventId] ?? []); }}
      onConfirmGroup={(dateEventIds, contactIds) => {
        const versions = Object.fromEntries(dateEventIds.map((dateEventId) => {
          const date = service.dates.find((item) => item.dateEventId === dateEventId);
          return [dateEventId, date?.version ?? 0];
        }));
        void confirm(id, serviceId, { dateEventIds, contactIds, versions }).then(() => setConflict(null)).catch((error: unknown) => {
          if (error instanceof PreparationConflictError) {
            setDrafts((current) => applyConflictToDrafts(current, error.current));
            setConflict("A equipe mudou. Confira a composição atual antes de confirmar.");
            return;
          }
          setConflict(error instanceof Error ? error.message : "Não foi possível confirmar.");
        });
      }}
      onCreate={() => setCreating(true)}
    />
    <ServiceRevisionEditor proposal={proposal} publicPath={publicPath} onlyServiceId={serviceId} />
    <Dialog open={creating} onOpenChange={setCreating}>
      <DialogContent>
        <DialogHeader><DialogTitle>Cadastrar parceiro</DialogTitle></DialogHeader>
        <ContactForm
          lockType={ContactType.SUPPLIER}
          contact={{ type: ContactType.SUPPLIER } as Contact}
          onCancel={() => setCreating(false)}
          onSubmit={async (data, extra) => {
            await createContact({ ...data, type: ContactType.SUPPLIER, venueId: proposal.venueId }, extra?.file);
            setCreating(false);
          }}
        />
      </DialogContent>
    </Dialog>
  </DashboardLayout>;
}
