import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PartnerPortalView } from "@/pages/PartnerPortal";
import type { PortalProjection } from "@/services/partner-portal.service";
import { Seller, sellerService } from "@/services/sellers.service";

type Props = {
  venueId: string;
  venueName: string;
  seller: Seller;
  canPreview: boolean;
  onVersionChange: (version: number) => void;
};

export function SellerPortalAccess({ venueId, seller, canPreview }: Props) {
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<PortalProjection | null>(null);

  useEffect(() => {
    if (!seller.enabled) setPreview(null);
  }, [seller.enabled, seller.sellerId, seller.version, venueId]);

  async function togglePreview() {
    if (preview) { setPreview(null); return; }
    setWorking(true);
    setMessage("");
    try { setPreview(await sellerService.preview(venueId, seller.sellerId)); }
    catch { setMessage("Não foi possível abrir a prévia."); }
    finally { setWorking(false); }
  }

  return (
    <section className="grid gap-3 rounded-xl border bg-card p-5" aria-label="Painel do vendedor">
      <h2 className="text-lg font-semibold">Painel do vendedor</h2>
      <p className="text-sm text-muted-foreground">O vendedor entra com a conta Google do e-mail cadastrado. Desativar o vendedor corta o acesso.</p>
      {canPreview && (
        <Button type="button" disabled={working} variant="ghost" className="w-fit" onClick={() => void togglePreview()}>
          {preview ? "Fechar prévia" : "Prévia do painel"}
        </Button>
      )}
      {message && <ErrorFeedback fallback={message} />}
      {preview && <PartnerPortalView projection={preview} />}
    </section>
  );
}
