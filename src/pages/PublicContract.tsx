import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ContarctPFFormPage } from "@/pages/ContarctPFForm";
import { ContarctPjFormPage } from "@/pages/ContarctPjForm";
import { proposalKeyMatches, publicContractKind, usePublicProposalKey } from "@/lib/proposal-public-url";
import { useProposalStore } from "@/store/proposalStore";

export function PublicContractPage() {
  const key = usePublicProposalKey();
  const fetchProposalById = useProposalStore((state) => state.fetchProposalById);
  const currentProposal = useProposalStore((state) => state.currentProposal);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!key) return;
    let active = true;
    setReady(false);
    fetchProposalById(key).finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [key, fetchProposalById]);

  const proposal = proposalKeyMatches(currentProposal, key) ? currentProposal : null;
  if (!ready) {
    return (
      <main role="status" aria-busy="true" className="mx-auto max-w-xl space-y-3 p-8">
        <span className="sr-only">Carregando contrato.</span>
        {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-12 motion-reduce:animate-none" />)}
      </main>
    );
  }
  if (!proposal) {
    return <main className="p-8 text-center"><ErrorFeedback fallback="Não foi possível carregar o contrato." onRetry={() => window.location.reload()} /></main>;
  }
  return publicContractKind(proposal) === "pj" ? <ContarctPjFormPage /> : <ContarctPFFormPage />;
}
