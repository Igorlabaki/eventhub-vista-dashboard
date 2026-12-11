import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { useEffect, useState } from "react";
import { QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { publicVenueLinksShareUrl, shareHostOf } from "@/lib/public-venue-links";
import { subscribeVenueShareHost } from "@/lib/use-venue-share-host";
import { venueService } from "@/services/venue.service";

export function LinkTreeQr({ url }: { url: string }) {
    return (
        <div className="flex justify-center rounded-xl bg-white p-4" data-link={url}>
            <QRCodeSVG value={url} size={220} includeMargin />
        </div>
    );
}

export function VenueLinkShareActions({ url, label }: { url: string; label: string }) {
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(url);
            notifySuccess({ title: "Link copiado", description: "O endereço está na área de transferência." });
        } catch (error) {
            notifyError(error, { fallback: "Não foi possível copiar o link. Tente novamente." });
        }
    };

    return (
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center" onClick={(event) => event.stopPropagation()}>
            <CopyLinkButton size="sm" className="rounded-full" aria-label={`Copiar link de ${label}`} onClick={copyLink}>
                Copiar link
            </CopyLinkButton>
            <Dialog>
                <DialogTrigger asChild>
                    <Button type="button" variant="shareOutline" size="sm" className="rounded-full" aria-label={`QR code de ${label}`}>
                        <QrCode aria-hidden="true" />
                        QR code
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-sm">
                    <DialogTitle>QR code de {label}</DialogTitle>
                    <DialogDescription>Aponte a câmera para abrir o link.</DialogDescription>
                    <LinkTreeQr url={url} />
                </DialogContent>
            </Dialog>
        </div>
    );
}

export function LinkTreeShareActions({ venueName, activeHost }: { venueName: string; activeHost?: string | null }) {
    const [loadedHost, setLoadedHost] = useState<string | null>(activeHost ?? null);
    const [revision, setRevision] = useState(0);

    useEffect(() => subscribeVenueShareHost(() => setRevision((current) => current + 1)), []);

    useEffect(() => {
        if (activeHost !== undefined) {
            setLoadedHost(activeHost);
            return;
        }
        const name = venueName.trim();
        if (!name) return;
        let active = true;
        venueService.getVenueDomain(name).then((data) => {
            if (!active) return;
            setLoadedHost(shareHostOf(data));
        }).catch(() => {
            if (active) setLoadedHost(null);
        });
        return () => {
            active = false;
        };
    }, [venueName, activeHost, revision]);

    const publicUrl = venueName.trim() ? publicVenueLinksShareUrl(venueName.trim(), loadedHost) : "";
    if (!publicUrl) return null;

    return (
        <>
            <Button asChild variant="outline" className="h-10 shrink-0 rounded-full">
                <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                    Abrir link tree
                </a>
            </Button>
            <Dialog>
                <DialogTrigger asChild>
                    <Button type="button" variant="outline" className="h-10 shrink-0 rounded-full" aria-label="QR code do link tree">
                        QR code
                    </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-sm">
                    <DialogTitle>QR code do link tree</DialogTitle>
                    <DialogDescription>Aponte a câmera para abrir o link tree deste espaço.</DialogDescription>
                    <LinkTreeQr url={publicUrl} />
                </DialogContent>
            </Dialog>
        </>
    );
}
