import { useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { Input } from "@/components/ui/input";
import { showSuccessToast } from "@/components/ui/success-toast";
import { useToast } from "@/hooks/use-toast";
import { proposalClientUrl } from "@/lib/proposal-public-url";
import { useVenueShareHost } from "@/lib/use-venue-share-host";
import { useProposalStore } from "@/store/proposalStore";
import { useVenueStore } from "@/store/venueStore";

export default function ProposalEventLinkSharePage() {
  const { id } = useParams();
  const { toast } = useToast();
  const { currentProposal } = useProposalStore();
  const { selectedVenue } = useVenueStore();
  const shareHost = useVenueShareHost(selectedVenue?.name);
  const link = id
    ? proposalClientUrl(
        {
          proposalId: id,
          venueName: selectedVenue?.name,
          clientName: currentProposal?.completeClientName,
          publicCode: currentProposal?.publicCode,
        },
        "evento",
        window.location.origin,
        shareHost,
      )
    : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      showSuccessToast({ title: "Link copiado", description: "O link do evento está na área de transferência." });
    } catch {
      toast({
        title: "Não foi possível copiar",
        description: "Selecione o link e copie manualmente.",
        variant: "destructive",
      });
    }
  };

  return (
    <DashboardLayout title="Link do evento" subtitle="Copie o endereço único deste orçamento">
      <div className="max-w-3xl space-y-2">
        <p className="text-sm font-medium">Link da página</p>
        <div className="flex gap-2">
          <Input readOnly value={link} aria-label="Link do evento" />
          <CopyLinkButton onClick={copyLink}>
            Copiar
          </CopyLinkButton>
        </div>
      </div>
    </DashboardLayout>
  );
}
