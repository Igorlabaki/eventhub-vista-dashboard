import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { shouldResolvePublicLinksHost } from "@/lib/public-venue-links";
import { venueService } from "@/services/venue.service";
import VenueLinks from "@/pages/VenueLinks";

type HostVenueLinksProps = {
    hostname?: string;
    resolve?: (host: string) => Promise<{ venueId: string; name: string }>;
};

export function HostVenueLinks({ hostname, resolve = venueService.resolveVenueDomain }: HostVenueLinksProps = {}) {
    const host = hostname ?? window.location.hostname;
    const canResolve = shouldResolvePublicLinksHost(host);
    const [venueName, setVenueName] = useState<string | null>(null);
    const [missing, setMissing] = useState(false);

    useEffect(() => {
        if (!canResolve) return;
        let active = true;
        resolve(host)
            .then((data) => {
                if (!active) return;
                setVenueName(data.name);
                setMissing(false);
            })
            .catch(() => {
                if (!active) return;
                setVenueName(null);
                setMissing(true);
            });
        return () => {
            active = false;
        };
    }, [canResolve, host, resolve]);

    if (!canResolve) return <p>Este endereço não abre um espaço.</p>;
    if (missing) return <main className="p-8"><ErrorFeedback fallback="Não foi possível abrir os links deste espaço." onRetry={() => window.location.reload()} /></main>;
    if (!venueName) return (
        <main role="status" aria-busy="true" className="min-h-screen space-y-3 p-8">
            <span className="sr-only">Carregando o link tree.</span>
            {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-14 motion-reduce:animate-none" />)}
        </main>
    );
    return <VenueLinks venueKey={venueName} />;
}
