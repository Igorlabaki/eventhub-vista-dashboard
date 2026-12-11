import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { serviceArtworkUrl, serviceService } from "@/services/service.service";
import type { ServiceArtwork } from "@/types/service";

export function ServiceArtworkGallery({ items, venueId, proposalKey, revisionId, editorProposalId }: {
  items: ServiceArtwork[];
  venueId: string;
  proposalKey?: string;
  revisionId?: string;
  editorProposalId?: string;
}) {
  const published = items.filter((item) => item.isPublic);
  if (!published.length) return null;
  return <section className="space-y-2">
    <h3 className="font-semibold">Artes do cardápio</h3>
    <ul className="grid gap-3 sm:grid-cols-2">
      {published.map((item) => {
        if (editorProposalId) return <PrivateArtwork key={item.id} item={item} venueId={venueId} proposalId={editorProposalId} />;
        const url = serviceArtworkUrl(venueId, item.id, proposalKey, revisionId);
        const label = item.caption || (item.mimeType === "application/pdf" ? "Baixar cardápio" : "Ampliar arte");
        return <li key={item.id}>
          <a href={url} target="_blank" rel="noreferrer" className="block text-sm underline">
            {item.mimeType === "image/webp" && <img src={url} loading="lazy" className="mb-1 h-auto w-full rounded-md" alt="" />}
            {label}{item.mimeType === "application/pdf" && " (PDF)"}
          </a>
        </li>;
      })}
    </ul>
  </section>;
}

function PrivateArtwork({ item, venueId, proposalId }: { item: ServiceArtwork; venueId: string; proposalId: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    serviceService.previewArtwork(venueId, item.id, proposalId).then((file) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(file);
      setUrl(objectUrl);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [venueId, item.id, proposalId]);
  const label = item.caption || "Arte do cardápio";
  return <li className="text-sm">
    {url ? <a href={url} download={item.mimeType === "application/pdf" ? "cardapio.pdf" : undefined}
      target="_blank" rel="noreferrer" className="block underline">
      {item.mimeType === "image/webp" && <img src={url} alt="" className="mb-1 h-auto w-full rounded-md" />}
      {label}
    </a> : failed ? <span>{label} · Prévia indisponível</span> : (
      <span role="status" aria-busy="true" className="block">
        <span className="sr-only">{label} · Carregando…</span>
        <Skeleton className="h-24 w-full motion-reduce:animate-none" />
      </span>
    )}
  </li>;
}
