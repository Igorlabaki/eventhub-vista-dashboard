import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PartnerPortalView } from "@/pages/PartnerPortal";
import type { PortalProjection } from "@/services/partner-portal.service";
import { sellerAccessFailure } from "@/lib/seller-access-failure";
import { Seller, sellerService } from "@/services/sellers.service";

type Props = {
  venueId: string;
  venueName: string;
  seller: Seller;
  canPreview: boolean;
  onVersionChange: (version: number) => void;
};

function sellerPortalLink(venueName: string, secret: string, origin: string) {
  const url = new URL(`/espaco/${encodeURIComponent(venueName)}/painel-vendedor`, origin);
  url.hash = new URLSearchParams({ k: secret }).toString();
  return url.toString();
}

export function SellerPortalAccess({ venueId, venueName, seller, canPreview, onVersionChange }: Props) {
  const [access, setAccess] = useState<boolean | null>(null);
  const [working, setWorking] = useState(false);
  const [link, setLink] = useState("");
  const [confirm, setConfirm] = useState<"rotate" | "revoke" | null>(null);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<PortalProjection | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    sellerService.access(venueId, seller.sellerId, controller.signal)
      .then((status) => { if (!controller.signal.aborted) setAccess(status.hasAccess); })
      .catch(() => {
        if (!controller.signal.aborted) setMessage("Não foi possível verificar o acesso.");
      });
    if (!seller.enabled) {
      setLink("");
      setPreview(null);
    }
    return () => controller.abort();
  }, [venueId, seller.sellerId, seller.version, seller.enabled]);

  async function mutate(operation: "issue" | "rotate" | "revoke") {
    if (working) return;
    setWorking(true);
    setMessage("");
    setConfirm(null);
    try {
      if (operation === "revoke") {
        await sellerService.revoke(venueId, seller.sellerId, seller.version);
        setAccess(false);
        setLink("");
        setMessage("Acesso revogado.");
      } else {
        const issued = await sellerService.issue(venueId, seller.sellerId, operation === "rotate", seller.version);
        const currentHost = window.location.hostname;
        const origin = currentHost === "localhost" || currentHost === "127.0.0.1" ? window.location.origin : "https://event-hub-dashboard.vercel.app";
        setLink(sellerPortalLink(venueName, issued.secret, origin));
        setAccess(true);
        onVersionChange(issued.version);
        setMessage("Copie o link agora. Ele é mostrado uma vez.");
      }
    } catch (error) {
      const failure = sellerAccessFailure(error);
      setLink("");
      setMessage(failure.message);
      if (failure.confirmRotation) setConfirm("rotate");
    } finally {
      setWorking(false);
    }
  }

  async function togglePreview() {
    if (preview) { setPreview(null); return; }
    setWorking(true);
    try { setPreview(await sellerService.preview(venueId, seller.sellerId)); }
    catch { setMessage("Não foi possível abrir a prévia."); }
    finally { setWorking(false); }
  }

  return (
    <section className="grid gap-3 rounded-xl border bg-card p-5" aria-label="Acesso privado do vendedor">
      <h2 className="text-lg font-semibold">Acesso privado do vendedor</h2>
      <p className="text-sm text-muted-foreground">Envie este acesso diretamente ao vendedor. Para clientes, use o link de orçamento.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={working || !seller.enabled || access === null} onClick={() => access ? setConfirm("rotate") : void mutate("issue")}>
          {access ? "Gerar novo acesso" : "Emitir acesso"}
        </Button>
        {access && <Button type="button" disabled={working} variant="outline" onClick={() => setConfirm("revoke")}>Revogar acesso</Button>}
        {canPreview && <Button type="button" disabled={working} variant="ghost" onClick={() => void togglePreview()}>{preview ? "Fechar prévia" : "Prévia do painel"}</Button>}
      </div>
      {confirm && <div className="grid gap-2 rounded-md border p-3">
        <p>{confirm === "rotate" ? "Gerar um novo acesso invalida o link e as sessões anteriores." : "O vendedor perde o acesso ao painel. O link público de orçamento continua disponível."}</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setConfirm(null)}>Cancelar</Button>
          <Button type="button" onClick={() => void mutate(confirm)}>Confirmar</Button>
        </div>
      </div>}
      {link && <div className="flex flex-wrap gap-2">
        <Input aria-label="Acesso privado recém-emitido" readOnly value={link} />
        <Button type="button" variant="secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(link); setLink(""); setMessage("Acesso privado copiado."); }
          catch { setMessage("Selecione e copie o endereço exibido."); }
        }}>Copiar acesso privado</Button>
      </div>}
      {message && <p role="status" className="text-sm">{message}</p>}
      {preview && <PartnerPortalView projection={preview} />}
    </section>
  );
}
