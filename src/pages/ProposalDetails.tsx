import { ErrorFeedback } from "@/components/ui/error-feedback";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { EventPendenciesCard } from "@/components/proposal/EventPendenciesCard";
import { ProposalReviewCard } from "@/components/event-review/ProposalReviewCard";
import { useProposalStore } from "@/store/proposalStore";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { notificationService } from "@/services/notification.service";
import { ProposalOptionsOverview } from "@/components/proposal/ProposalOptionsOverview";
import { ProposalServicesSummary } from "@/components/proposal/ProposalServicesSummary";
import { ApprovedServiceSheet } from "@/components/proposal/ApprovedServiceSheet";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { useToast } from "@/hooks/use-toast";
import { trafficSourceLabel } from "@/components/proposal/forms/constants";
import { proposalTypeWithCategoryLabel } from "@/lib/event-category";
import { proposalClientPath, proposalClientUrl } from "@/lib/proposal-public-url";
import { useVenueShareHost } from "@/lib/use-venue-share-host";
import { useVenueStore } from "@/store/venueStore";
import { proposalService } from "@/services/proposal.service";
import { ProposalReferralView } from "@/types/proposal";
import { PartnerOriginSeal } from "@/components/proposal/PartnerOriginSeal";
import { partnerRateLabel } from "@/lib/partner-origin";
import { sellerRateOrigin } from "@/types/partner";

function ProposalDetailsSkeleton() {
  return (
    <div className="mx-auto bg-white rounded-2xl shadow-lg border border-gray-100 p-8 flex flex-col gap-8 mt-8 max-w-xl animate-pulse">
      {/* Título */}
      <div className="h-6 w-1/3 bg-gray-200 rounded mb-6 mx-auto" />
      {/* Ícones e infos */}
      <div className="flex flex-col sm:flex-row justify-center gap-6 mb-6">
        <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-4 py-2 shadow-sm w-36">
          <div className="h-6 w-6 bg-gray-300 rounded-full" />
          <div className="h-4 w-8 bg-gray-300 rounded" />
          <div className="h-3 w-12 bg-gray-200 rounded" />
        </div>
        <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-4 py-2 shadow-sm w-36">
          <div className="h-6 w-6 bg-gray-300 rounded-full" />
          <div className="h-4 w-16 bg-gray-300 rounded" />
        </div>
        <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-4 py-2 shadow-sm w-36">
          <div className="h-6 w-6 bg-gray-300 rounded-full" />
          <div className="h-4 w-16 bg-gray-300 rounded" />
        </div>
      </div>
      {/* Card de valores */}
      <div className="bg-gray-200 rounded-xl p-6 mb-6 w-full max-w-md mx-auto flex flex-col gap-3">
        <div className="flex justify-between">
          <div className="h-4 w-24 bg-gray-300 rounded" />
          <div className="h-4 w-16 bg-gray-300 rounded" />
        </div>
        <div className="flex justify-between">
          <div className="h-4 w-24 bg-gray-300 rounded" />
          <div className="h-4 w-16 bg-gray-300 rounded" />
        </div>
        <div className="flex justify-between">
          <div className="h-4 w-24 bg-gray-300 rounded" />
          <div className="h-4 w-16 bg-gray-300 rounded" />
        </div>
        <div className="flex justify-between mt-4">
          <div className="h-5 w-20 bg-gray-400 rounded" />
          <div className="h-5 w-24 bg-gray-400 rounded" />
        </div>
      </div>
      {/* Descrição */}
      <div>
        <div className="h-4 w-24 bg-gray-200 rounded mb-2" />
        <div className="h-8 w-full bg-gray-100 rounded" />
      </div>
      {/* Informações pessoais */}
      <div>
        <div className="h-5 w-1/4 bg-gray-200 rounded mb-4 mx-auto" />
        <div className="flex flex-col gap-3 items-center">
          <div className="h-4 w-40 bg-gray-200 rounded" />
          <div className="h-4 w-40 bg-gray-200 rounded" />
          <div className="h-4 w-40 bg-gray-200 rounded" />
          <div className="h-4 w-40 bg-gray-200 rounded" />
          <div className="h-4 w-40 bg-gray-200 rounded" />
        </div>
      </div>
    </div>
  );
}

export default function ProposalDetails() {
  const [search] = useSearchParams();
  const { id } = useParams();
  const { selectedVenue } = useVenueStore();
  const shareHost = useVenueShareHost(selectedVenue?.name);
  const queryClient = useQueryClient();
  const { fetchProposalById, currentProposal, isLoading, error, setCurrentProposal } =
    useProposalStore();
  const { currentUserVenuePermission } = useUserVenuePermissionStore();
  const { toast } = useToast();
  const [origin, setOrigin] = useState<ProposalReferralView | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchProposalById(id).then((proposal) => {
      if (!active || !proposal?.id) return;
      notificationService.markReadByProposal(proposal.id)
        .then(() => queryClient.invalidateQueries({ queryKey: ["notifications", proposal.venueId] }))
        .catch(() => undefined);
    });

    return () => {
      active = false;
      setCurrentProposal(null);
    };
  }, [id, fetchProposalById, setCurrentProposal, queryClient]);

  useEffect(() => {
    const venueId = currentProposal?.venueId;
    const proposalId = currentProposal?.id;
    const allowed = currentUserVenuePermission?.venueId === venueId
      && currentUserVenuePermission.permissions.split(",").some((permission) => permission.trim() === "VIEW_SELLER_ORIGIN" || permission.trim() === "VIEW_PARTNER_ORIGIN");
    if (!allowed || !venueId || proposalId !== id) {
      setOrigin(null);
      return;
    }
    let active = true;
    proposalService.getProposalReferral(venueId, proposalId)
      .then((view) => {
        if (active) setOrigin(view);
      })
      .catch(() => {
        if (active) setOrigin(null);
      });
    return () => {
      active = false;
    };
  }, [id, currentProposal?.id, currentProposal?.venueId, currentUserVenuePermission]);

  const hasViewValuesPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes("VIEW_AMOUNTS");
  };

  const hasViewPersonalInfoPermission = () => {
    if (!currentUserVenuePermission?.permissions) return false;
    return currentUserVenuePermission.permissions.includes(
      "VIEW_PROPOSAL_PERSONAL_INFO"
    );
  };

  const handleShareProposal = async () => {
    if (!id || currentProposal?.id !== id) return;

    const proposalLink = {
      proposalId: id,
      venueName: selectedVenue?.id === currentProposal.venueId ? selectedVenue.name : undefined,
      clientName: currentProposal.completeClientName,
      publicCode: currentProposal.publicCode,
    };
    const link = currentProposal.optionSet?.publishedRevision
      ? new URL(proposalClientPath(proposalLink), window.location.origin).href
      : proposalClientUrl(proposalLink, undefined, undefined, shareHost);
          try {
        await navigator.clipboard.writeText(link);
        notifySuccess({
          title: "Link copiado!",
          description: "O link foi copiado para a área de transferência.",
        });
    } catch (error) {
      notifyError(error, { title: "Erro ao copiar", fallback: "Não foi possível copiar o link. Tente novamente." });
    }
  };

  const proposalReady = currentProposal?.id === id && Array.isArray(currentProposal.proposalServices);

  if (isLoading || (currentProposal?.id === id && !proposalReady))
    return (
      <DashboardLayout
        title="Detalhes do Orçamento"
        subtitle="Visão geral do orçamento/proposta"
      >
        <ProposalDetailsSkeleton />
      </DashboardLayout>
    );

  if (!currentProposal)
    return (
      <DashboardLayout
        title="Detalhes do Orçamento"
        subtitle="Visão geral do orçamento/proposta"
      >
        {error && id ? <ErrorFeedback fallback={error} onRetry={() => void fetchProposalById(id)} />
          : <p className="py-8 text-center">Orçamento não encontrado.</p>}
      </DashboardLayout>
    );

  const {
    completeClientName,
    email,
    whatsapp,
    description,
    trafficSource,
    knowsVenue,
    createdAt,
    type,
    eventCategory,
  } = currentProposal;
  const published = Boolean(currentProposal.optionSet?.publishedRevision);
  const permissions = currentUserVenuePermission?.venueId === currentProposal.venueId
    ? currentUserVenuePermission.permissions : undefined;
  const canEditOptions = Boolean(permissions?.includes("EDIT_VENUE_INFO") || permissions?.includes("EDIT_VENUE_PROPOSALS"));

  return (
    <DashboardLayout
      title="Orçamento"
      subtitle="Visão geral do orçamento/proposta"
    >
      {proposalReady && id && <EventPendenciesCard venueId={currentProposal.venueId} proposalId={id}
        dateEventId={search.get("dateEventId") || undefined} permissions={new Set(permissions?.split(",").map(value => value.trim()))} />}
      <div className="mb-3 flex flex-wrap items-start gap-3 empty:hidden">
        {(permissions?.includes("VIEW_VENUE_TASKS") || permissions?.includes("EDIT_VENUE_TASKS")) &&
          (permissions.includes("VIEW_VENUE_EVENTS") || permissions.includes("VIEW_VENUE_CALENDAR")) && (
            <Link className="flex min-h-11 min-w-0 flex-[1_1_20rem] items-center gap-1 rounded-xl border bg-card px-3 py-2 text-sm font-medium text-indigo-700 underline-offset-4 hover:underline focus-visible:underline dark:text-indigo-300"
              to={`/venue/${currentProposal.venueId}/tasks?view=all&proposal=${currentProposal.id}`}>
              <span>Tarefas das datas deste evento</span>
              <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
            </Link>
          )}
        {proposalReady && id && <ProposalReviewCard key={id} venueId={currentProposal.venueId} id={id} />}
      </div>
      {permissions?.split(",").some((permission) => permission.trim() === "VIEW_SELLER_ORIGIN" || permission.trim() === "VIEW_PARTNER_ORIGIN") && origin?.referrer ? (
        <div className="mb-3 flex max-w-full flex-wrap items-center gap-2">
          <PartnerOriginSeal origin={origin.referrer} />
          {partnerRateLabel(origin.rateBps) ? (
            <span className="text-xs text-slate-600">
              {partnerRateLabel(origin.rateBps)}{origin.rateEstimated ? " (estimada)" : ""}
              {origin.rateOrigin ? ` · ${sellerRateOrigin(origin.rateOrigin)}` : ""}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="w-full  mb-1">
        <CopyLinkButton
          className="w-full [&_svg]:mr-2"
          onClick={handleShareProposal}
        >
          {published ? "Copiar link das opções" : "Copiar link do orçamento"}
        </CopyLinkButton>
      </div>
      <div className="mx-auto flex flex-col md:flex-row   gap-2">
        {currentProposal.optionSet && (published || canEditOptions) ? (
          <ProposalOptionsOverview proposal={currentProposal} published={published}
            canEdit={canEditOptions} showAmounts={Boolean(permissions?.includes("VIEW_AMOUNTS"))} description={description} />
        ) : <ProposalServicesSummary hasViewValuesPermission={hasViewValuesPermission()} canEditOptions={canEditOptions} />}
        <ApprovedServiceSheet proposal={currentProposal} />
        {/* Informações Pessoais */}
        {hasViewPersonalInfoPermission() && (
          <div className=" rounded-xl p-6  bg-white shadow-md w-full  mx-auto">
            <h1 className="text-2xl font-bold text-center text-primary mb-10">
              Informações Pessoais
            </h1>
            <div className="flex flex-col gap-3 items-center w-full">
              <div className="w-full flex justify-between">
                <span className="text-gray-500">Nome:</span>{" "}
                <span className="font-semibold text-gray-600">
                  {completeClientName || "-"}
                </span>
              </div>
              <div className="w-full flex justify-between">
                <span className="text-gray-500">Email:</span>{" "}
                <span className="font-semibold text-gray-600">
                  {email || "-"}
                </span>
              </div>
              <div className="w-full flex justify-between">
                <span className="text-gray-500">Whatsapp:</span>{" "}
                <span className="font-semibold text-gray-600">
                  {whatsapp || "-"}
                </span>
              </div>
              <div className="w-full flex justify-between">
                <span className="text-gray-500">Já conhece o espaço:</span>{" "}
                <span className="font-semibold text-gray-600">
                  {knowsVenue ? "Sim" : "Não"}
                </span>
              </div>
              <div className="w-full flex justify-between">
                <span className="text-gray-500">Por onde nos conheceu:</span>{" "}
                <span className="font-semibold text-gray-600">
                  {trafficSourceLabel(trafficSource)}
                </span>
              </div>
              <div className="w-full flex justify-between">
                <span className="text-gray-500">Tipo do evento:</span>{" "}
                <span className="font-semibold text-gray-600">
                  {proposalTypeWithCategoryLabel(type, eventCategory)}
                </span>
              </div>
              <div className="w-full flex justify-between">
                <span className="text-gray-500">Data do orcamento:</span>{" "}
                <span className="font-semibold text-gray-600">
                  {createdAt
                    ? new Date(createdAt).toLocaleDateString("pt-BR")
                    : "-"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
