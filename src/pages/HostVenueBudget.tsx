import { useEffect, useState } from "react";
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
  if (!result) return <p role="status">Carregando formulário…</p>;
  if (!("path" in result)) return <p>Espaço não encontrado.</p>;
  return <Navigate to={{ pathname: result.path, search }} replace />;
}
