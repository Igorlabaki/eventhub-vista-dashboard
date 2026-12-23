import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { eventPreparationService, type PreparationConflictBody } from "@/services/event-preparation.service";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ContactForm } from "@/components/contact/contact-form";
import { PreparationDetailBody, PreparationGeneral } from "@/components/proposal/PreparationPanels";
import { ServiceRevisionEditor } from "@/components/proposal/ServiceRevisionEditor";
import { ServiceMenuContent, hasServiceMenu } from "@/components/proposal/forms/PublicServiceDetail";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { preparationEntryPath } from "@/lib/event-preparation-nav";
import { proposalClientPath } from "@/lib/proposal-public-url";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { wallClockDateBr } from "@/lib/wall-clock-datetime";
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
  const proposal = currentProposal?.id === proposalId ? currentProposal : null;
  const [failedProposalId, setFailedProposalId] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const preparation = useQuery({
    queryKey: ["event-preparation", proposalId],
    enabled: Boolean(proposalId && proposal?.approved),
    queryFn: () => load(proposalId!),
    retry: false,
  });

  useEffect(() => {
    if (!proposalId || proposal) return;
    let active = true;
    setFailedProposalId(undefined);
    void fetchProposalById(proposalId).then((result) => {
      if (active && !result) setFailedProposalId(proposalId);
    });
    return () => { active = false; };
  }, [proposalId, proposal, fetchProposalById, attempt]);

  return {
    proposal,
    view: view ?? null,
    failed: Boolean(proposalId && !proposal && failedProposalId === proposalId) || (preparation.isError && !view),
    retry: () => proposal ? void preparation.refetch() : setAttempt((previous) => previous + 1),
  };
}

export function EventPreparationPage() {
  const { id } = useParams<{ id: string }>();
  const [search] = useSearchParams();
  const { proposal, view, failed, retry } = usePreparationProposal(id);
  const { selectedVenue } = useVenueStore();
  if (failed) return <DashboardLayout title="Preparação de serviços">
    <ErrorFeedback fallback="Não foi possível abrir a preparação de serviços." onRetry={retry} />
  </DashboardLayout>;
  if (!id || !proposal || (proposal.approved && !view)) {
    return <DashboardLayout title="Preparação de serviços"><ContentSkeleton label="Carregando preparação de serviços…" blocks={["h-7 w-44","h-20","h-20","h-20"]} /></DashboardLayout>;
  }
  const entry = proposal.approved && search.get("visao") !== "geral"
    ? preparationEntryPath(view?.services ?? [])
    : null;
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
  return <PreparationServiceDetail key={`${id}/${serviceId}`} id={id} serviceId={serviceId} />;
}

type TeamDraft = { contactIds: string[]; version: number };
type TeamWrite = { action: "save" | "confirm"; dateEventIds: string[] };
const conflictMessage = "A equipe foi alterada em outra sessão. Confira a lista atual antes de tentar novamente.";

function PreparationServiceDetail({ id, serviceId }: { id?: string; serviceId?: string }) {
  const [search] = useSearchParams();
  const { proposal, view, failed, retry } = usePreparationProposal(id);
  const service = view?.services.find((item) => item.serviceId === serviceId) ?? null;
  const createContact = useContactStore((state) => state.createContact);
  const contacts = useQuery({
    queryKey: ["preparation-contacts", id],
    enabled: Boolean(id && service),
    queryFn: ({ signal }) => eventPreparationService.contacts(id!, signal),
  });
  const permissions = useUserVenuePermissionStore((state) => state.currentUserVenuePermission?.permissions ?? "");
  const save = useEventPreparationStore((state) => state.save);
  const confirm = useEventPreparationStore((state) => state.confirm);
  const load = useEventPreparationStore((state) => state.load);
  const [drafts, setDrafts] = useState<Record<string, TeamDraft>>({});
  const [conflicts, setConflicts] = useState<Record<string, TeamDraft>>({});
  const [writing, setWriting] = useState<TeamWrite | null>(null);
  const activeWrite = useRef<TeamWrite | null>(null);
  const [creating, setCreating] = useState(false);
  const { selectedVenue } = useVenueStore();
  const canEdit = permissions.includes("EDIT_VENUE_PROPOSALS");
  const canCreate = permissions.includes("EDIT_VENUE_CONTACTS");

  if (failed) return <DashboardLayout title="Preparação de serviços">
    <ErrorFeedback fallback="Não foi possível abrir a preparação de serviços." onRetry={retry} />
  </DashboardLayout>;
  if (id && proposal && (!proposal.approved || (view && !service))) {
    return <Navigate to={`/proposal/${id}/preparacao?visao=geral`} replace />;
  }
  if (!id || !serviceId || !proposal || !service) {
    return <DashboardLayout title="Preparação de serviços"><ContentSkeleton label="Carregando preparação de serviços…" blocks={["h-7 w-56","h-14","h-28","h-36"]} /></DashboardLayout>;
  }

  const publicPath = proposalClientPath({
    proposalId: proposal.id,
    publicCode: proposal.publicCode,
    venueName: selectedVenue?.id === proposal.venueId ? selectedVenue.name : undefined,
    clientName: proposal.completeClientName,
  });

  const selected = Object.fromEntries(service.dates.map((date) => [
    date.dateEventId, drafts[date.dateEventId]?.contactIds ?? date.contactIds,
  ]));

  function reviewConflict(dateEventId: string, keepSelection: boolean) {
    const current = conflicts[dateEventId];
    if (!current || activeWrite.current?.dateEventIds.includes(dateEventId)) return;
    setDrafts((previous) => ({
      ...previous,
      [dateEventId]: { version: current.version, contactIds: keepSelection ? selected[dateEventId] : current.contactIds },
    }));
    setConflicts(({ [dateEventId]: _reviewed, ...remaining }) => remaining);
  }

  async function writeTeam(action: TeamWrite["action"], dateEventIds: string[], contactIds: string[]) {
    if (!id || !serviceId || !service || !canEdit || activeWrite.current
      || dateEventIds.some((dateEventId) => conflicts[dateEventId])) return;
    const dates = service.dates.filter((date) => dateEventIds.includes(date.dateEventId));
    if (!dates.length || dates.length !== dateEventIds.length) return;
    const versions = Object.fromEntries(dates.map((date) => [
      date.dateEventId, drafts[date.dateEventId]?.version ?? date.version,
    ]));
    const operation = { action, dateEventIds };
    activeWrite.current = operation;
    setWriting(operation);
    try {
      if (action === "save") {
        await save(id, serviceId, dateEventIds[0], contactIds, versions[dateEventIds[0]]);
      } else {
        await confirm(id, serviceId, { dateEventIds, contactIds, versions });
      }
      setDrafts((previous) => Object.fromEntries(
        Object.entries(previous).filter(([dateEventId]) => !dateEventIds.includes(dateEventId)),
      ));
      const description = action === "save"
        ? "Equipe salva como rascunho. Você pode confirmar depois."
        : dates.length === 1
          ? `Equipe confirmada para ${wallClockDateBr(dates[0].startDate)}.`
          : `Equipe confirmada para ${dates.length} datas.`;
      notifySuccess({ description });
    } catch (error) {
      if (error instanceof PreparationConflictError) {
        notifyError(conflictMessage);
        setDrafts((previous) => ({
          ...previous,
          ...Object.fromEntries(dateEventIds.map((dateEventId) => [
            dateEventId, { contactIds, version: versions[dateEventId] },
          ])),
        }));
        let current: NonNullable<PreparationConflictBody["current"]> = error.current;
        try {
          const refreshed = await load(id);
          current = refreshed.services.find((item) => item.serviceId === serviceId)
            ?.dates.filter((date) => dateEventIds.includes(date.dateEventId)) ?? [];
        } catch {
          // The conflict response still supplies the composition for review.
        }
        setConflicts((previous) => ({
          ...previous,
          ...Object.fromEntries(current.map((date) => [date.dateEventId, date])),
        }));
      } else {
        notifyError(error, {
          fallback: action === "save"
            ? "Não foi possível salvar a equipe. Tente novamente."
            : "Não foi possível confirmar a equipe. Tente novamente.",
        });
      }
    } finally {
      activeWrite.current = null;
      setWriting(null);
    }
  }

  return <DashboardLayout title={service.name}>
    <div className="mx-auto max-w-7xl space-y-4 sm:space-y-5">
      <Link
        to={`/proposal/${id}/preparacao?visao=geral`}
        className="inline-flex items-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Preparação de serviços
      </Link>
      {contacts.isError && <Alert variant="destructive" className="bg-card">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <ErrorFeedback error={contacts.error} fallback="Não foi possível carregar a equipe e os parceiros." />
          <Button type="button" variant="outline" onClick={() => void contacts.refetch()}>Tentar novamente</Button>
        </AlertDescription>
      </Alert>}
      <PreparationDetailBody
        service={service}
        focusedDateId={search.get("dateEventId") || undefined}
        drafts={selected}
        contacts={contacts.data ?? []}
        contactsStatus={contacts.isPending
          ? <ContentSkeleton label="Carregando equipe e parceiros…" blocks={["h-10","h-10","h-10"]} />
          : contacts.isError ? false : undefined}
        canEdit={canEdit}
        headerAction={canCreate && <Button
          type="button"
          variant="outline"
          className="border-primary/40 text-primary"
          onClick={() => setCreating(true)}
        >
          <Plus className="size-4" aria-hidden="true" />
          Cadastrar parceiro
        </Button>}
        conflicts={conflicts}
        writing={writing}
        onReviewConflict={reviewConflict}
        onToggle={(dateEventId, contactId) => {
          if (activeWrite.current?.dateEventIds.includes(dateEventId)) return;
          const date = service.dates.find((item) => item.dateEventId === dateEventId);
          if (!date) return;
          setDrafts((current) => {
            const draft = current[dateEventId] ?? date;
            const contactIds = draft.contactIds.includes(contactId)
              ? draft.contactIds.filter((id) => id !== contactId)
              : [...draft.contactIds, contactId];
            return { ...current, [dateEventId]: { contactIds, version: draft.version } };
          });
        }}
        onSave={(dateEventId) => void writeTeam("save", [dateEventId], selected[dateEventId])}
        onConfirmGroup={(dateEventIds, contactIds) => void writeTeam("confirm", dateEventIds, contactIds)}
      />
      {(() => {
        const line = proposal.proposalServices?.find((item) => item.serviceId === serviceId);
        return hasServiceMenu(line?.menu) ? <section className="rounded-lg border bg-card p-4" aria-label="Cardápio contratado">
          <h2 className="mb-3 text-lg font-semibold">Cardápio contratado</h2>
          <ServiceMenuContent menu={line?.menu} />
        </section> : null;
      })()}
      <ServiceRevisionEditor proposal={proposal} publicPath={publicPath} onlyServiceId={serviceId} />
    </div>
    <Dialog open={creating} onOpenChange={setCreating}>
      <DialogContent>
        <DialogHeader><DialogTitle>Cadastrar parceiro</DialogTitle></DialogHeader>
        <ContactForm
          lockType={ContactType.SUPPLIER}
          contact={{ type: ContactType.SUPPLIER } as Contact}
          onCancel={() => setCreating(false)}
          onSubmit={async (data, extra) => {
            await createContact({ ...data, type: ContactType.SUPPLIER, venueId: proposal.venueId }, extra?.file);
            await contacts.refetch();
            setCreating(false);
          }}
        />
      </DialogContent>
    </Dialog>
  </DashboardLayout>;
}
