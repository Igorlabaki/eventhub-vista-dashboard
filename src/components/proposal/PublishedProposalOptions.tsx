import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { handleBackendError } from "@/lib/error-handler";
import { optionMoney, optionPeriod } from "@/lib/published-proposal-option";
import { proposalOptionsService, type PublishedOption, type ReviewedOptionAdjustment } from "@/services/proposal-options.service";

export function ProposalOptionConfirmation({ option, revision, selectedId, reference, onChoice, onReload, closed, preview, reviewedAdjustment }: {
  option: PublishedOption;
  revision: number;
  selectedId: string | null;
  reference?: string;
  closed?: boolean;
  preview?: boolean;
  onChoice?: (optionId: string) => void;
  onReload?: () => Promise<void> | void;
  reviewedAdjustment?: ReviewedOptionAdjustment;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const canChoose = preview || (reference && !selectedId && !closed);

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (preview) {
      setOpen(false);
      return;
    }
    if (!reference || !open || pending) return;
    setPending(true);
    setError("");
    try {
      const result = await proposalOptionsService.choose(reference, {
        revision, optionId: option.id, reviewedAdjustment,
      });
      onChoice?.(result.selectedOptionId);
      setOpen(false);
    } catch (error) {
      setError(handleBackendError(error, "Não foi possível confirmar a opção. Tente novamente.").message);
      setStale((error as { response?: { status?: number } })?.response?.status === 409);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite">
        {selectedId && <p>{selectedId === option.id ? "Opção escolhida. A equipe do espaço seguirá com o fechamento." : "Outra opção já foi escolhida."}</p>}
      </div>
      {canChoose && <Button type="button" onClick={() => {
        setError(""); setStale(false); setOpen(true);
      }}>Escolher esta opção</Button>}
      <Dialog open={open} onOpenChange={(value) => { if (!pending) setOpen(value); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar escolha</DialogTitle>
            <DialogDescription>Confira as condições da opção antes de confirmar.</DialogDescription>
          </DialogHeader>
          {open && <form onSubmit={confirm} className="space-y-4">
            <div className="space-y-1 rounded-md bg-muted p-3">
              <strong>{option.name}</strong>
              <p>{optionPeriod(option)}</p>
              <p>{optionMoney(option.totalAmount)}</p>
            </div>
            {error && <ErrorFeedback fallback={error} />}
            <DialogFooter>
              {stale ? <Button type="button" disabled={pending} onClick={async () => {
                setPending(true);
                try {
                  await onReload?.();
                  setOpen(false);
                } catch (error) {
                  setError(handleBackendError(error, "Não foi possível revisar a cotação. Tente novamente.").message);
                } finally {
                  setPending(false);
                }
              }}>Atualizar opções</Button>
                : <Button disabled={pending} type="submit">
                    {pending ? "Confirmando…" : preview ? "Simular confirmação" : "Confirmar escolha"}
                  </Button>}
            </DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
