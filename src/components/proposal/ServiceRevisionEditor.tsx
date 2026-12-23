import { notifySuccess } from "@/lib/user-feedback";
import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { menuValidationMessage, removeUnavailableMenuPhotos, ServiceMenuEditor } from "@/components/service/ServiceMenuEditor";
import { ServiceAddOnsEditor } from "@/components/service/ServiceAddOnsEditor";
import { ServiceArtworkEditor } from "@/components/service/ServiceArtworkEditor";
import { proposalServiceRevisionService, type ServiceRevisionInput } from "@/services/proposal-service-revision.service";
import type { Proposal } from "@/types/proposal";
import { serviceCommercialBlocks } from "@/lib/service-commercial-blocks";

export function ServiceRevisionEditor({ proposal, publicPath, onlyServiceId, showPublish = true }: {
  proposal: Proposal;
  publicPath: string;
  onlyServiceId?: string;
  showPublish?: boolean;
}) {
  const [input, setInput] = useState<ServiceRevisionInput>({});
  const [uploads, setUploads] = useState<Record<string, boolean>>({});
  const [menuError, setMenuError] = useState("");
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(() => new Date(proposal.updatedAt).toISOString());
  const publish = useMutation({
    mutationFn: () => proposalServiceRevisionService.publish(proposal.id, input, expectedUpdatedAt),
    onSuccess: (revision) => {
      setExpectedUpdatedAt(revision.updatedAt);
      notifySuccess({ description: "Link da revisão gerado." });
    },
  });
  const lines = (proposal.proposalServices ?? []).filter((line) => {
    if (onlyServiceId && line.serviceId !== onlyServiceId) return false;
    const blocks = serviceCommercialBlocks(line, line.service);
    return blocks.menu || blocks.gallery || blocks.addOns || blocks.attendance;
  });
  if (!proposal.approved || proposal.type === "BARTER" || !lines.length) return null;
  const hasChanges = Object.keys(input).length > 0;
  const link = publish.data ? `${window.location.origin}${publicPath}?revisao-servicos=${publish.data.id}` : "";

  return <details className="rounded-lg border bg-card p-4">
    <summary className="cursor-pointer font-semibold">Preparar revisão dos serviços</summary>
    <div className="mt-3 space-y-3">
      <p className="text-sm">O cliente precisa aprovar a mudança. Documentos assinados e cobranças emitidas exigem revisão pela equipe.</p>
      {lines.map((line) => {
        const id = line.serviceId;
        const attendance = input.serviceAttendance?.find((entry) => entry.serviceId === id);
        const attended = attendance ? attendance.attended : line.manualAttendance ? line.quantity ?? undefined : undefined;
        const half = attendance?.half ?? line.halfQuantity ?? 0;
        const changeAttendance = (nextAttended: number | undefined, nextHalf: number) => setInput((current) => ({
          ...current,
          serviceAttendance: [
            ...(current.serviceAttendance ?? lines.flatMap((saved) => saved.halfQuantity == null ? [] : [{
              serviceId: saved.serviceId, attended: saved.manualAttendance ? saved.quantity ?? undefined : undefined,
              half: saved.halfQuantity,
            }])).filter((entry) => entry.serviceId !== id),
            { serviceId: id, attended: nextAttended, half: nextHalf },
          ],
        }));
        const blocks = serviceCommercialBlocks(line, line.service);
        return <details key={id} className="rounded-md border p-3">
          <summary className="cursor-pointer">{line.serviceName ?? line.service?.name ?? "Serviço"}</summary>
          <div className="mt-3 space-y-3">
            {blocks.attendance && <div className="grid gap-2 sm:grid-cols-2">
              <label>Pessoas atendidas<Input type="number" min={0} max={proposal.guestNumber} value={attended ?? ""}
                placeholder={String(proposal.guestNumber)} onChange={(e) => changeAttendance(e.target.value === "" ? undefined : Number(e.target.value), half)} /></label>
              <label>Meias<Input type="number" min={0} max={attended ?? proposal.guestNumber} value={half}
                onChange={(e) => changeAttendance(attended, Number(e.target.value))} /></label>
            </div>}
            {blocks.menu && <ServiceMenuEditor value={input.serviceMenus?.[id] ?? line.menu ?? []}
              gallery={input.serviceGalleries?.[id] ?? line.gallery ?? []} eventOnly
              onChange={(menu) => {
                setMenuError("");
                setInput((current) => ({ ...current, serviceMenus: { ...current.serviceMenus, [id]: menu } }));
              }} />}
            {blocks.addOns && <ServiceAddOnsEditor value={input.serviceAddOns?.[id] ?? line.addOns ?? []} guestCount={proposal.guestNumber}
              onChange={(items) => setInput((current) => ({ ...current, serviceAddOns: { ...current.serviceAddOns, [id]: items } }))} />}
            {blocks.gallery && <ServiceArtworkEditor value={input.serviceGalleries?.[id] ?? line.gallery ?? []} venueId={proposal.venueId} proposalId={proposal.id}
              onChange={(items) => setInput((current) => ({
                ...current,
                serviceGalleries: { ...current.serviceGalleries, [id]: items },
                serviceMenus: {
                  ...current.serviceMenus,
                  [id]: removeUnavailableMenuPhotos(current.serviceMenus?.[id] ?? line.menu ?? [], items),
                },
              }))}
              onBusy={(busy) => setUploads((current) => ({ ...current, [id]: busy }))} />}
          </div>
        </details>;
      })}
      {showPublish && <Button type="button" disabled={!hasChanges || publish.isPending || Object.values(uploads).some(Boolean)}
        onClick={() => {
          const invalid = Object.values(input.serviceMenus ?? {}).map(menuValidationMessage).find(Boolean);
          if (invalid) setMenuError(invalid);
          else publish.mutate();
        }}>Gerar link da revisão</Button>}
      {menuError && <p role="alert" className="text-sm text-destructive">{menuError}</p>}
      {publish.isError && <ErrorFeedback error={publish.error} fallback="Não foi possível gerar a revisão." />}
      {link && <label className="block text-sm">Link para aprovação<Input readOnly value={link} onFocus={(e) => e.target.select()} /></label>}
    </div>
  </details>;
}
