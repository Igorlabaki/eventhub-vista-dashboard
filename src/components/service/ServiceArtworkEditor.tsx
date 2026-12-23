import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { serviceService } from "@/services/service.service";
import type { ServiceArtwork } from "@/types/service";
import { useArchiveOffer } from "@/components/documentation/useArchiveOffer";

export function ServiceArtworkEditor({ venueId, proposalId, value, onChange, onBusy }: {
  venueId: string;
  proposalId?: string;
  value: ServiceArtwork[];
  onChange: (items: ServiceArtwork[]) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const [pending, setPending] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const activeUpload = useRef(false);
  const [progress, setProgress] = useState<{ name: string; status: "Aguardando" | "Enviando" | "Enviado" | "Falhou" }[]>([]);
  const [preview, setPreview] = useState<{ url: string; item: ServiceArtwork }>();
  const [previewError, setPreviewError] = useState(false);
  const archive = useArchiveOffer(venueId);
  function offerArtworks(items: ServiceArtwork[]) {
    archive.show({
      origin: "Arquivos de cardápio enviados.",
      sources: items.map((item) => ({
        kind: "SERVICE_ARTWORK", id: item.id, context: proposalId,
        label: item.caption?.replace(/[\p{Cc}/\\]/gu, " ").trim() || undefined,
      })),
    });
  }
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  async function openPreview(item: ServiceArtwork) {
    setPreviewError(false);
    try {
      const blob = await serviceService.previewArtwork(venueId, item.id, proposalId);
      setPreview({ item, url: URL.createObjectURL(blob) });
    } catch {
      setPreviewError(true);
    }
  }

  async function upload(files: File[], retry = false) {
    if (activeUpload.current) return;
    activeUpload.current = true;
    setBusy(true);
    onBusy?.(true);
    setProgress(files.map((file) => ({ name: file.name, status: "Aguardando" })));
    const mark = (index: number, status: typeof progress[number]["status"]) =>
      setProgress((current) => current.map((entry, position) => position === index ? { ...entry, status } : entry));
    try {
      const uploaded = [...value];
      const successful: ServiceArtwork[] = [];
      const failed: File[] = [];
      for (const [index, file] of files.entries()) {
        mark(index, "Enviando");
        try {
          const artwork = await serviceService.uploadArtwork(venueId, file, proposalId);
          const item = { ...artwork, caption: file.name.slice(0, 160) };
          uploaded.push(item);
          successful.push(item);
          mark(index, "Enviado");
        } catch {
          failed.push(file);
          mark(index, "Falhou");
        }
      }
      setPending(retry ? failed : [...pending, ...failed]);
      onChange(uploaded);
      if (failed.length) {
        notifyError(undefined, { fallback: successful.length
          ? `${successful.length} arquivo(s) enviado(s). Tente reenviar os ${failed.length} restantes.`
          : "Não foi possível enviar as artes. Tente novamente." });
      } else if (successful.length) {
        notifySuccess({ description: successful.length === 1 ? "Arte enviada." : "Artes enviadas." });
      }
      if (successful.length) offerArtworks(successful);
    } finally {
      activeUpload.current = false;
      setBusy(false);
      onBusy?.(false);
    }
  }

  return <fieldset className="space-y-2">
    <legend className="text-sm font-medium">Artes do cardápio</legend>
    <Input type="file" multiple accept="image/*,application/pdf" disabled={busy} aria-label="Selecionar artes"
      onChange={(event) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = "";
        if (files.length) void upload(files);
      }} />
    {progress.length > 0 && <ul aria-label="Progresso dos arquivos" aria-live="polite" className="text-sm text-muted-foreground">
      {progress.map((file, index) => <li key={index} className="break-words">{file.name} · {file.status}</li>)}
    </ul>}
    {previewError && <ErrorFeedback fallback="Não foi possível abrir a prévia desta arte." />}
    {preview && <div className="space-y-2 rounded-md border p-2">
      {preview.item.mimeType === "image/webp" ? <img src={preview.url} alt={preview.item.caption}
        className="max-h-60 w-full object-contain" /> : <a href={preview.url} download="cardapio.pdf" className="underline">Baixar PDF</a>}
      <Button type="button" variant="ghost" onClick={() => setPreview(undefined)}>Fechar prévia</Button>
    </div>}
    {pending.length > 0 && <div className="space-y-2">
      <ul aria-label="Arquivos aguardando reenvio">
        {pending.map((file, index) => <li key={index}>{file.name}</li>)}
      </ul>
      <Button type="button" variant="outline" disabled={busy} onClick={() => void upload(pending, true)}>Reenviar arquivos com falha</Button>
    </div>}
    {value.map((item, index) => {
      const update = (patch: Partial<ServiceArtwork>) =>
        onChange(value.map((entry) => entry.id === item.id ? { ...entry, ...patch } : entry));
      return <div key={item.id} className="space-y-1 rounded-md border p-2">
        <Input value={item.caption} aria-label="Legenda" maxLength={160} disabled={busy}
          onChange={(event) => update({ caption: event.target.value })} />
        <label className="block text-sm"><input type="checkbox" checked={item.isPublic} disabled={busy}
          onChange={(event) => update({ isPublic: event.target.checked })} /> Mostrar na apresentação</label>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => void openPreview(item)}>Prévia</Button>
        {archive.canArchive && <Button type="button" variant="ghost" disabled={busy} onClick={() => offerArtworks([item])}>
          Adicionar à Documentação
        </Button>}
        {index > 0 && <Button type="button" variant="ghost" disabled={busy} onClick={() => {
          const next = [...value];
          [next[index - 1], next[index]] = [next[index], next[index - 1]];
          onChange(next);
        }}>Subir</Button>}
        {index < value.length - 1 && <Button type="button" variant="ghost" disabled={busy} onClick={() => {
          const next = [...value];
          [next[index + 1], next[index]] = [next[index], next[index + 1]];
          onChange(next);
        }}>Descer</Button>}
        <Button type="button" variant="ghost" disabled={busy}
          onClick={() => onChange(value.filter((entry) => entry.id !== item.id))}>Remover</Button>
      </div>;
    })}
    {archive.dialog}
  </fieldset>;
}
