import { useState } from "react";
import { Link2, QrCode } from "lucide-react";
import { LinkTreeQr } from "@/components/venue/LinkTreeShareActions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { showSuccessToast } from "@/components/ui/success-toast";

const shareButtonClass =
  "h-10 rounded-full border-primary/40 bg-white text-primary hover:bg-primary/5 hover:text-primary";

export function BudgetFormShareActions({ url }: { url: string }) {
  const [qrOpen, setQrOpen] = useState(false);

  return (
    <>
      <div className="flex shrink-0 gap-2">
        <Button
          type="button"
          variant="outline"
          className={shareButtonClass}
          aria-label="Copiar link do formulário de orçamento"
          data-form-url={url}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            showSuccessToast({
              title: "Link copiado!",
              description: "O link para o formulário de orçamento foi copiado.",
            });
          }}
        >
          <Link2 className="h-4 w-4" />
          Copiar link
        </Button>
        <Button
          type="button"
          variant="outline"
          className={shareButtonClass}
          aria-label="QR code do formulário de orçamento"
          onClick={() => setQrOpen(true)}
        >
          <QrCode className="h-4 w-4" />
          QR code
        </Button>
      </div>
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogTitle>QR code do formulário de orçamento</DialogTitle>
          <DialogDescription>Aponte a câmera para abrir o formulário de orçamento deste espaço.</DialogDescription>
          <LinkTreeQr url={url} />
        </DialogContent>
      </Dialog>
    </>
  );
}
