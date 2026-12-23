import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { serviceArtworkUrl, serviceService } from "@/services/service.service";
import type { ServiceArtwork, ServiceMenu } from "@/types/service";

export function ServiceArtworkGallery({ items, venueId, proposalKey, revisionId, editorProposalId, editor = false, menu }: {
  items: ServiceArtwork[];
  venueId: string;
  proposalKey?: string;
  revisionId?: string;
  editorProposalId?: string;
  editor?: boolean;
  menu?: ServiceMenu | null;
}) {
  const dishPhotos = new Set(menu?.flatMap((section) => section.items.map((item) => item.photoArtworkId)));
  const published = items.filter((item) => item.isPublic && !dishPhotos.has(item.id));
  if (!published.length) return null;
  return <section className="space-y-2">
    <h3 className="font-semibold">Artes do cardápio</h3>
    <ul className="grid gap-3 sm:grid-cols-2">
      {published.map((item) => {
        if (editor || editorProposalId) return <PrivateArtwork key={item.id} item={item} venueId={venueId} proposalId={editorProposalId} />;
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

export function ServiceMenuPhoto({ artworkId, items, venueId, proposalKey, revisionId, editor = false, editorProposalId, className }: {
  artworkId: string;
  items: ServiceArtwork[];
  venueId: string;
  proposalKey?: string;
  revisionId?: string;
  editor?: boolean;
  editorProposalId?: string;
  className?: string;
}) {
  const item = items.find((art) => art.id === artworkId && art.mimeType === "image/webp");
  if (!item || (!editor && !item.isPublic)) return null;
  return <ArtworkImage key={item.id} item={item} venueId={venueId} proposalKey={proposalKey} revisionId={revisionId}
    privatePreview={editor || Boolean(editorProposalId)} proposalId={editorProposalId} className={className} />;
}

function ArtworkImage({ item, venueId, proposalKey, revisionId, privatePreview, proposalId, className }: {
  item: ServiceArtwork;
  venueId: string;
  proposalKey?: string;
  revisionId?: string;
  privatePreview: boolean;
  proposalId?: string;
  className?: string;
}) {
  const [preview, setPreview] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!privatePreview) return;
    let active = true;
    let url: string | undefined;
    setFailed(false);
    setPreview(undefined);
    serviceService.previewArtwork(venueId, item.id, proposalId).then((file) => {
      if (!active) return;
      url = URL.createObjectURL(file);
      setPreview(url);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [item.id, privatePreview, proposalId, venueId]);
  const src = privatePreview ? preview : serviceArtworkUrl(venueId, item.id, proposalKey, revisionId);
  if (!src || failed) return null;
  return <img src={src} loading="lazy" alt="" className={className ?? "aspect-video w-full rounded-lg object-cover"}
    onError={() => setFailed(true)} />;
}

function PrivateArtwork({ item, venueId, proposalId }: { item: ServiceArtwork; venueId: string; proposalId?: string }) {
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
