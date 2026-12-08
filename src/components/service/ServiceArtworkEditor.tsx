import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { serviceService } from "@/services/service.service";
import type { ServiceArtwork } from "@/types/service";

export function ServiceArtworkEditor({ venueId, proposalId, value, onChange, onBusy }: {
  venueId: string;
  proposalId?: string;
  value: ServiceArtwork[];
  onChange: (items: ServiceArtwork[]) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const [pending, setPending] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ url: string; item: ServiceArtwork }>();
  const [previewError, setPreviewError] = useState(false);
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

  async function upload(files: File[]) {
    setBusy(true);
    onBusy?.(true);
    try {
      const uploaded = [...value];
      const failed: File[] = [];
      for (const file of files) {
        try {
          const artwork = await serviceService.uploadArtwork(venueId, file, proposalId);
          uploaded.push({ ...artwork, caption: file.name.slice(0, 160) });
        } catch {
          failed.push(file);
        }
      }
      setPending(failed);
      onChange(uploaded);
    } finally {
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
        if (files.length) void upload([...pending, ...files]);
      }} />
    {busy && <p role="status">Enviando arquivos…</p>}
    {previewError && <p role="alert">Não foi possível abrir a prévia desta arte.</p>}
    {preview && <div className="space-y-2 rounded-md border p-2">
      {preview.item.mimeType === "image/webp" ? <img src={preview.url} alt={preview.item.caption}
        className="max-h-60 w-full object-contain" /> : <a href={preview.url} download="cardapio.pdf" className="underline">Baixar PDF</a>}
      <Button type="button" variant="ghost" onClick={() => setPreview(undefined)}>Fechar prévia</Button>
    </div>}
    {pending.length > 0 && <div role="alert">
      Não foi possível enviar {pending.map((file) => file.name).join(", ")}.
      <Button type="button" variant="outline" disabled={busy} onClick={() => void upload(pending)}>Tentar novamente</Button>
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
        {index > 0 && <Button type="button" variant="ghost" disabled={busy} onClick={() => {
          const next = [...value];
          [next[index - 1], next[index]] = [next[index], next[index - 1]];
          onChange(next);
        }}>Subir</Button>}
        <Button type="button" variant="ghost" disabled={busy}
          onClick={() => onChange(value.filter((entry) => entry.id !== item.id))}>Remover</Button>
      </div>;
    })}
  </fieldset>;
}
