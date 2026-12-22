import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Navigate, useLocation } from "react-router-dom";
import { shouldResolvePublicLinksHost } from "@/lib/public-venue-links";
import { publicVenueBudgetFormPath } from "@/lib/public-venue-presentation";
import { venueService } from "@/services/venue.service";

export function HostVenueBudget() {
  const { search } = useLocation();
  const host = window.location.hostname;
  const [result, setResult] = useState<{ path: string } | { error: true }>();

  useEffect(() => {
    if (!shouldResolvePublicLinksHost(host)) return;
    let active = true;
    venueService.resolveVenueDomain(host).then(({ name }) => {
      if (active) setResult({ path: publicVenueBudgetFormPath(name) });
    }).catch(() => {
      if (active) setResult({ error: true });
    });
    return () => { active = false; };
  }, [host]);

  if (!shouldResolvePublicLinksHost(host)) return <p>Espaço não encontrado.</p>;
  if (!result) return (
    <main role="status" aria-busy="true" className="min-h-screen space-y-3 p-8">
      <span className="sr-only">Carregando formulário…</span>
      {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-14 motion-reduce:animate-none" />)}
    </main>
  );
  if (!("path" in result)) return <main className="p-8"><ErrorFeedback fallback="Não foi possível abrir o formulário deste espaço." onRetry={() => window.location.reload()} /></main>;
  return <Navigate to={{ pathname: result.path, search }} replace />;
}
