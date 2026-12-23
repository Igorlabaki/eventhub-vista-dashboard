import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ServiceArtworkEditor } from "@/components/service/ServiceArtworkEditor";
import { ServiceMenuPhoto } from "@/components/service/ServiceArtworkGallery";
import { identifyMenu, menuValidationMessage, removeUnavailableMenuPhotos, ServiceMenuEditor } from "@/components/service/ServiceMenuEditor";
import type { ServiceArtwork, ServiceMenu } from "@/types/service";

type Composition = { menu: ServiceMenu; gallery: ServiceArtwork[] };

export function ProposalServiceMenu({ serviceName, optionName, value, catalog, venueId, proposalId, onApply, onBusy }: {
  serviceName: string;
  optionName?: string;
  value: Composition;
  catalog: Composition;
  venueId: string;
  proposalId: string;
  onApply: (composition: Composition) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const [draft, setDraft] = useState<Composition>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const count = value.menu.reduce((total, section) => total + section.items.length, 0);

  function openChange(open: boolean) {
    if (!open && busy) return;
    setError("");
    setConfirmRestore(false);
    setDraft(open ? { ...value, menu: identifyMenu(value.menu) } : undefined);
  }

  function apply() {
    if (!draft || busy) return;
    const message = menuValidationMessage(draft.menu);
    if (message) return setError(message);
    onApply(draft);
    openChange(false);
  }

  return <div className="flex flex-wrap items-center gap-2">
    <Dialog open={draft !== undefined} onOpenChange={openChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">Personalizar para este evento</Button>
      </DialogTrigger>
      {draft && <DialogContent className="max-h-[86vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Personalizar {serviceName}</DialogTitle>
          <DialogDescription>{optionName ? `Os ajustes valem para a opção ${optionName} deste evento.`
            : "Os ajustes valem para este orçamento."} Salve o orçamento para confirmar a composição.</DialogDescription>
        </DialogHeader>
        <ServiceMenuEditor value={draft.menu} gallery={draft.gallery} eventOnly disabled={busy}
          renderPhoto={(artworkId) => <ServiceMenuPhoto artworkId={artworkId} items={draft.gallery} venueId={venueId}
            editor editorProposalId={proposalId} className="h-12 w-12 shrink-0 rounded-md object-cover" />}
          onChange={(menu) => setDraft((current) => current && ({ ...current, menu }))} />
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer text-sm font-medium">Fotos e arquivos deste cardápio</summary>
          <div className="mt-3">
            <ServiceArtworkEditor venueId={venueId} proposalId={proposalId} value={draft.gallery}
              onChange={(gallery) => setDraft((current) => current && ({
                gallery,
                menu: removeUnavailableMenuPhotos(current.menu, gallery),
              }))}
              onBusy={(active) => { setBusy(active); onBusy?.(active); }} />
          </div>
        </details>
        {confirmRestore ? <div className="rounded-md border p-3">
          <p className="mb-2 text-sm">Restaurar o catálogo substitui os pratos e as artes desta edição.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => {
            setDraft({ ...catalog, menu: identifyMenu(catalog.menu) });
            setConfirmRestore(false);
            setError("");
          }}>Restaurar cardápio</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmRestore(false)}>Manter edição</Button>
        </div> : <Button type="button" variant="ghost" size="sm" className="justify-self-start"
          disabled={busy} onClick={() => setConfirmRestore(true)}>Restaurar do catálogo</Button>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={() => openChange(false)}>Cancelar</Button>
          <Button type="button" disabled={busy} onClick={apply}>{optionName ? "Aplicar nesta opção" : "Aplicar neste orçamento"}</Button>
        </DialogFooter>
      </DialogContent>}
    </Dialog>
    <span className="text-xs text-muted-foreground">{count ? `${count} ${count === 1 ? "item no cardápio" : "itens no cardápio"}` : "Sem cardápio"}</span>
  </div>;
}
