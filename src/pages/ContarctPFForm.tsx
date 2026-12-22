import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useEffect, useState } from "react";
import { proposalKeyMatches, usePublicProposalKey } from "@/lib/proposal-public-url";
import { PublicVenueListShell } from "@/components/proposal/PublicVenueListShell";
import { usePublicListVenue } from "@/components/proposal/usePublicListVenue";
import PFContractPersonalInfoForm from "@/components/proposal/forms/PFContractPersonalInfoForm";
import { useProposalStore } from "@/store/proposalStore";

export function ContarctPFFormPage() {
  const id = usePublicProposalKey();
  const fetchProposalById = useProposalStore((s) => s.fetchProposalById);
  const currentProposal = useProposalStore((s) => s.currentProposal);
  const [proposalReady, setProposalReady] = useState(false);

  useEffect(() => {
    if (!id || !fetchProposalById) return;
    let active = true;
    setProposalReady(false);
    fetchProposalById(id).finally(() => {
      if (active) setProposalReady(true);
    });
    return () => {
      active = false;
    };
  }, [id, fetchProposalById]);

  const proposal = proposalKeyMatches(currentProposal, id) ? currentProposal : null;
  const { venue, contentReady } = usePublicListVenue(proposal?.venueId, proposalReady);

  if (!id) {
    return <div>Erro: ID da proposta não encontrado</div>;
  }

  return (
    <PublicVenueListShell venue={venue} contentReady={contentReady} variant="people" proposalId={proposal?.id}>
      {(surface) =>
        proposal ? (
          <PFContractPersonalInfoForm surface={surface} />
        ) : (
          <ErrorFeedback fallback="Não foi possível carregar o contrato." onRetry={() => window.location.reload()} />
        )
      }
    </PublicVenueListShell>
  );
}
