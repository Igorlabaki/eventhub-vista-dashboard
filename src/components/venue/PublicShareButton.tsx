import { notifySuccess } from "@/lib/user-feedback";
import { useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function PublicShareButton({
  label,
  iconOnly = false,
  className,
  shareUrl,
}: {
  label: string;
  iconOnly?: boolean;
  className?: string;
  shareUrl?: string;
}) {
  const [manualUrl, setManualUrl] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);

  async function sharePage() {
    const { origin, pathname } = window.location;
    const url = shareUrl ?? origin + pathname;
    const data = { url };

    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      notifySuccess({ title: "Link copiado", description: "O endereço está na área de transferência." });
    } catch {
      setManualUrl(url);
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={iconOnly ? label : undefined}
        className={cn(
          "inline-flex min-h-11 items-center justify-center gap-2 border border-current/40 text-sm font-medium hover:bg-current/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
          iconOnly ? "w-11 rounded-xl" : "rounded-full px-5 py-2",
          className,
        )}
        onClick={sharePage}
      >
        <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        {!iconOnly && label}
      </button>
      <Dialog open={Boolean(manualUrl)} onOpenChange={(open) => { if (!open) setManualUrl(""); }}>
        <DialogContent
          className="sm:max-w-md"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            buttonRef.current?.focus();
          }}
        >
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>Selecione e copie o endereço abaixo.</DialogDescription>
          <Input aria-label="Endereço da página" readOnly value={manualUrl} onFocus={(event) => event.currentTarget.select()} />
        </DialogContent>
      </Dialog>
    </>
  );
}
