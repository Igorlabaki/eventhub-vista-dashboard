import { useEffect, useState } from "react";
import { useArchiveOffer } from "./useArchiveOffer";
import type { Contract } from "./api";

export function useContractArchive(venueId: string | undefined, proposalId: string | undefined, variant: Contract["variant"]) {
  const archive = useArchiveOffer(venueId);
  const [last, setLast] = useState<{ file: File; contract: Contract }>();
  const session = archive.access.scope[2];
  useEffect(() => { setLast(undefined); }, [venueId, proposalId, session]);
  const generated = last?.contract.proposalId === proposalId ? last : undefined;

  function onGenerated({ blob, filename }: { blob: Blob; filename: string }) {
    if (!proposalId || (!archive.canArchive && !archive.access.loading)) return;
    const contract = { proposalId, variant, generatedAt: new Date().toISOString(), generationId: crypto.randomUUID() };
    const title = filename.replace(/\.pdf$/i, "").replace(/[\p{Cc}/\\]/gu, " ").trim().slice(0, 176);
    const file = new File([blob], `${title || "Contrato"}.pdf`, { type: "application/pdf" });
    setLast({ file, contract });
    archive.show({ files: [file], contract });
  }
  return {
    onGenerated,
    canReopen: archive.canArchive && Boolean(generated),
    reopen: () => { if (generated) archive.show({ files: [generated.file], contract: generated.contract }); },
    leaveHint: generated
      ? "Se sair desta tela, gere o contrato de novo ou envie o PDF que você baixou."
      : "O PDF desta geração não está mais disponível nesta tela. Gere um novo contrato ou envie o PDF que você baixou.",
    dialog: archive.dialog,
  };
}
