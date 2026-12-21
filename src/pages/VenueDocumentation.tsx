import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Folder as FolderIcon, FolderPlus, Upload, MoreHorizontal } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { FolderBrowser, MemberPicker } from "@/components/documentation/ArchiveDialog";
import { useArchiveOffer } from "@/components/documentation/useArchiveOffer";
import {
  documentationApi, documentationError, documentationKindLabel, documentationPage, useDocumentation, useDocumentationFolders,
  type Entries, type Folder, type Item, type Members, type TrashEntry, type TrashPage,
} from "@/components/documentation/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/axios";
import { notifySuccess } from "@/lib/user-feedback";

type Row = { type: "folder"; entry: Folder } | { type: "item"; entry: Item };
type Action = "new" | "rename" | "move" | "remove" | "audience" | "restore";
type Selection = { action: Action; row?: Row; trash?: TrashEntry };
const titles: Record<Action, string> = {
  new: "Nova pasta", rename: "Renomear", move: "Mover para outra pasta",
  remove: "Remover da pasta?", audience: "Acesso à pasta", restore: "Restaurar",
};

function ManageEntry({ venueId, folderId, selection, onClose }: {
  venueId: string; folderId: string | null; selection: Selection; onClose: (folder?: string) => void;
}) {
  const entry = selection.row?.entry;
  const { action } = selection;
  const [name, setName] = useState(entry?.name ?? "");
  const [destination, setDestination] = useState<string | null>(folderId);
  const [restricted, setRestricted] = useState(selection.row?.type === "folder" && selection.row.entry.restricted);
  const [members, setMembers] = useState<string[]>();
  const [options, setOptions] = useState(false);
  const [canSkip, setCanSkip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const access = useDocumentation(venueId);
  const client = useQueryClient();
  const base = documentationApi(venueId);
  const currentMembers = useQuery({
    queryKey: [...access.scope, "members", entry?.id], enabled: action === "audience" && Boolean(entry),
    queryFn: async ({ signal }) => (await api.get<Members>(`${base}/members`, { params: { folderId: entry?.id }, signal })).data,
  });
  const removingFolder = action === "remove" && selection.row?.type === "folder";
  const impact = useQuery({
    queryKey: [...access.scope, "folder-impact", entry?.id], enabled: removingFolder,
    queryFn: async ({ signal }) => (await api.get<{ folders: number; files: number }>(`${base}/folders/${entry?.id}/impact`, { signal })).data,
  });
  const targetMembers = members ?? currentMembers.data?.selected ?? [];
  const showName = action === "rename" || action === "new" || (action === "restore" && options);
  const showFolders = action === "move" || (action === "restore" && options);
  const showAudience = action === "audience" || action === "new";

  async function confirm(skipUnavailable = false) {
    setBusy(true);
    setError("");
    try {
      const path = entry && `${base}/${selection.row?.type === "folder" ? "folders" : "items"}/${entry.id}`;
      let createdFolder: string | undefined;
      if (action === "new") {
        const response = await api.post<Folder>(`${base}/folders`, {
          parentId: folderId, name, scope: restricted ? "RESTRICTED" : "INHERIT", memberIds: targetMembers,
        });
        createdFolder = response.data.id;
      } else if (action === "remove") {
        await api.delete(path!);
      } else if (action === "restore") {
        await api.post(`${base}/trash/${selection.trash?.id}/restore`, {
          ...(options ? { folderId: destination, name: name.trim() || undefined } : {}), skipUnavailable,
        });
      } else {
        const payload = action === "rename" ? { name } : action === "move"
          ? (selection.row?.type === "folder" ? { parentId: destination } : { folderId: destination })
          : { scope: restricted ? "RESTRICTED" : "INHERIT", memberIds: targetMembers };
        await api.patch(path!, { ...payload, revision: entry?.revision });
      }
      await client.invalidateQueries({ queryKey: access.scope });
      notifySuccess({ title: action === "remove" ? "Movido para a lixeira." : action === "restore" ? "Item restaurado." : "Alteração salva." });
      onClose(createdFolder);
    } catch (err) {
      const issue = documentationError(err, "Não foi possível concluir a ação. Tente novamente.");
      if (issue.code === "RESTORE_NAME_TAKEN") setOptions(true);
      if (issue.code === "SOURCE_UNAVAILABLE") setCanSkip(true);
      setError(issue.message);
    } finally { setBusy(false); }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogTitle>{titles[action]}</DialogTitle>
      <DialogDescription>{action === "remove"
        ? "O arquivo continua disponível na origem."
        : entry?.name ?? selection.trash?.name ?? "Organize os documentos deste espaço."}</DialogDescription>
      {removingFolder && impact.isPending && <p role="status" className="text-sm">Verificando o conteúdo da pasta…</p>}
      {removingFolder && impact.isError && <p role="alert" className="text-sm">{documentationError(impact.error, "Não foi possível verificar o conteúdo da pasta.").message}</p>}
      {removingFolder && impact.data && <p className="text-sm">
        Serão removidas {impact.data.folders} subpasta(s) e {impact.data.files} arquivo(s) visíveis na pasta.
      </p>}
      <fieldset disabled={busy} className="space-y-3">
        {showName && <label className="block text-sm">Nome
          <Input maxLength={selection.row?.type === "item" || selection.trash?.type === "file" ? 180 : 120}
            value={name} onChange={(event) => setName(event.target.value)} />
        </label>}
        {showFolders && <FolderBrowser venueId={venueId} folderId={destination} onChange={setDestination} />}
        {showAudience && <>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={restricted} onChange={(event) => setRestricted(event.target.checked)} /> Pasta restrita
          </label>
          {restricted && <MemberPicker venueId={venueId} folderId={action === "audience" ? entry?.id : undefined}
            value={targetMembers} onChange={setMembers} />}
        </>}
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || ((action === "new" || action === "rename") && !name.trim()) ||
          (action === "audience" && !currentMembers.isSuccess) || (removingFolder && !impact.isSuccess)} onClick={() => void confirm()}>
          {busy ? "Salvando…" : action === "remove" ? "Remover da pasta" : action === "restore" ? "Restaurar" : "Salvar"}
        </Button>
        {canSkip && <Button variant="outline" disabled={busy} onClick={() => void confirm(true)}>Restaurar itens disponíveis</Button>}
        {action === "restore" && !options && <Button variant="ghost" disabled={busy} onClick={() => setOptions(true)}>Escolher outro destino</Button>}
        <Button variant="ghost" disabled={busy} onClick={() => onClose()}>Cancelar</Button>
      </div>
    </DialogContent>
  </Dialog>;
}

function blobDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function FilePreview({ venueId, item, onClose }: { venueId: string; item: Item; onClose: () => void }) {
  const [preview, setPreview] = useState<{ url: string; mime: string }>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const url = `${documentationApi(venueId)}/items/${item.id}/file`;
  useEffect(() => {
    if (item.mime === "application/xml") {
      setLoading(false);
      setError("Não foi possível abrir a prévia. Você pode baixar o arquivo.");
      return;
    }
    const controller = new AbortController();
    let blobUrl: string | undefined;
    void api.get<Blob>(url, { params: { disposition: "inline" }, responseType: "blob", signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (/^(image\/(jpeg|png|webp|gif)|application\/pdf)$/.test(data.type)) {
          blobUrl = URL.createObjectURL(data);
          setPreview({ url: blobUrl, mime: data.type });
        } else setError("Não foi possível abrir a prévia. Você pode baixar o arquivo.");
      }).catch(() => { if (!controller.signal.aborted) setError("Não foi possível abrir a prévia. Você pode baixar o arquivo."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [url, item.mime]);

  async function download() {
    try { blobDownload((await api.get<Blob>(url, { responseType: "blob" })).data, item.name); }
    catch { setError(documentationError(null, "Não foi possível baixar o arquivo agora. Tente novamente.").message); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto">
      <DialogTitle className="break-words">{item.name}</DialogTitle>
      <DialogDescription>Prévia do arquivo</DialogDescription>
      {loading && <p role="status">Carregando arquivo…</p>}
      {error && <p role="status">{error}</p>}
      {preview?.mime.startsWith("image/") && <img className="mx-auto max-h-[60dvh] object-contain" src={preview.url} alt={item.name} />}
      {preview?.mime === "application/pdf" && <iframe title={item.name} className="h-[55dvh] w-full" src={preview.url} />}
      <Button variant="outline" onClick={() => void download()}>Baixar arquivo</Button>
    </DialogContent>
  </Dialog>;
}

function DocumentationLibrary({ venueId, folderId }: { venueId: string; folderId: string | null }) {
  const archive = useArchiveOffer(venueId);
  const access = archive.access;
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [trashOpen, setTrashOpen] = useState(false);
  const [selection, setSelection] = useState<Selection>();
  const [preview, setPreview] = useState<Item>();
  const [uploadError, setUploadError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const base = documentationApi(venueId);
  const listing = useInfiniteQuery({
    queryKey: [...access.scope, "entries", folderId, query], enabled: Boolean(access.capabilities), initialPageParam: "",
    queryFn: async ({ pageParam, signal }) => (await api.get<Entries>(`${base}/entries`, {
      params: { folderId: folderId ?? undefined, q: query, cursor: pageParam || undefined }, signal,
    })).data,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const folderListing = useDocumentationFolders(venueId, folderId, !query && !trashOpen);
  const trash = useInfiniteQuery({
    queryKey: [...access.scope, "trash"], enabled: trashOpen && access.capabilities?.manage === true, initialPageParam: "",
    queryFn: async ({ pageParam, signal }) => (await api.get<TrashPage>(`${base}/trash`, {
      params: { cursor: pageParam || undefined }, signal,
    })).data,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const trashEntries = trash.data?.pages.flatMap((page) => page.entries) ?? [];
  const page = listing.data?.pages[0];
  const items = listing.data?.pages.flatMap((section) => section.items) ?? [];
  const folders = query ? [] : folderListing.data?.pages.flatMap((section) => section.folders) ?? [];
  const editable = Boolean(access.capabilities?.edit);
  const uploadAllowed = editable;
  const manage = Boolean(access.capabilities?.manage);


  function filesSelected(files: File[]) {
    setUploadError("");
    if (files.length > 20) return setUploadError("Envie até 20 arquivos por vez.");
    if (files.length) archive.show({ files, startIn: folderId });
  }

  function actions(row: Row) {
    const canDownload = row.type === "item";
    if (!editable && !manage && !canDownload) return null;
    return <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Ações de ${row.entry.name}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canDownload && <DropdownMenuItem onSelect={() => {
          void api.get<Blob>(`${base}/items/${row.entry.id}/file`, { responseType: "blob" })
            .then(({ data }) => blobDownload(data, row.entry.name))
            .catch(() => setUploadError("Não foi possível baixar o arquivo agora. Tente novamente."));
        }}>Baixar</DropdownMenuItem>}
        {editable && <DropdownMenuItem onSelect={() => setSelection({ row, action: "rename" })}>Renomear</DropdownMenuItem>}
        {editable && <DropdownMenuItem onSelect={() => setSelection({ row, action: "move" })}>Mover</DropdownMenuItem>}
        {manage && row.type === "folder" && <DropdownMenuItem onSelect={() => setSelection({ row, action: "audience" })}>Acesso à pasta</DropdownMenuItem>}
        {manage && <DropdownMenuItem onSelect={() => setSelection({ row, action: "remove" })}>Remover da pasta</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>;
  }

  if (access.loading) return <p role="status">Carregando Documentação…</p>;
  if (!access.capabilities) return <div className="space-y-2"><p role="alert">
    {documentationError(access.error, "A Documentação não está disponível neste espaço.").message}</p>
    {access.enabled && <Button variant="outline" onClick={() => void access.refresh()}>Tentar novamente</Button>}</div>;
  return <div className="space-y-5" onDragOver={(event) => { if (uploadAllowed) event.preventDefault(); }}
    onDrop={(event) => { if (uploadAllowed) { event.preventDefault(); filesSelected(Array.from(event.dataTransfer.files)); } }}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Caminho da pasta" className="flex flex-wrap gap-2 text-sm">
        <Link to={documentationPage(venueId)} className="underline-offset-4 hover:underline">Documentação</Link>
        {page?.breadcrumbs.map((folder) => <span key={folder.id}>
          <span aria-hidden="true" className="pr-2">/</span><Link to={documentationPage(venueId, folder.id)} className="hover:underline">{folder.name}</Link>
        </span>)}
      </nav>
      <div className="flex flex-wrap gap-2">
        {manage && <Button variant="ghost" onClick={() => setTrashOpen(!trashOpen)}>{trashOpen ? "Voltar aos arquivos" : "Lixeira"}</Button>}
        {editable && !trashOpen && <>
          <Button variant="outline" onClick={() => setSelection({ action: "new" })}><FolderPlus className="mr-2 h-4 w-4" />Nova pasta</Button>
          {uploadAllowed && <Button onClick={() => input.current?.click()}><Upload className="mr-2 h-4 w-4" />Enviar arquivos</Button>}
          <input ref={input} type="file" multiple className="hidden" accept=".pdf,.xml,.jpg,.jpeg,.png,.webp"
            onChange={(event) => { filesSelected(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
        </>}
      </div>
    </div>
    {uploadError && <p role="alert">{uploadError}</p>}
    {trashOpen ? <section className="space-y-2">
      <h2 className="text-lg font-semibold">Lixeira</h2>
      {trash.isPending && <p role="status">Carregando itens da lixeira…</p>}
      {trash.isError && <p role="alert">{documentationError(trash.error, "Não foi possível abrir a lixeira.").message}</p>}
      {!trash.isPending && !trash.isError && !trashEntries.length && <p className="text-sm text-muted-foreground">A lixeira está vazia.</p>}
      {trashEntries.map((entry) => <div key={entry.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
        <span className="min-w-0 break-words">{entry.name}
          <span className="block text-xs text-muted-foreground">
            {entry.type === "folder" ? "Pasta" : "Arquivo"}
            {entry.path?.length ? ` · ${["Documentação", ...entry.path.map((folder) => folder.name)].join(" / ")}` : ""}
            {entry.deletedAt ? ` · ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(entry.deletedAt))}` : ""}
          </span>
        </span>
        <Button variant="outline" onClick={() => setSelection({ action: "restore", trash: entry })}>Restaurar</Button>
      </div>)}
      {trash.hasNextPage && <Button variant="outline" disabled={trash.isFetchingNextPage} onClick={() => void trash.fetchNextPage()}>
        {trash.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
      </Button>}
    </section> : <>
      {folderId && page?.breadcrumbs.length ? <p className="text-sm text-muted-foreground">
        Destino do envio: {["Documentação", ...page.breadcrumbs.map((folder) => folder.name)].join(" / ")}
      </p> : null}
      <form className="flex max-w-lg gap-2" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
        <Input type="search" aria-label="Buscar documentos" placeholder="Buscar documentos pelo nome" value={search}
          onChange={(event) => { setSearch(event.target.value); if (!event.target.value) setQuery(""); }} />
        <Button type="submit" variant="outline">Buscar</Button>
      </form>
      {listing.isPending && <p role="status">Carregando pastas e arquivos…</p>}
      {listing.isError && <div className="space-y-2" role="alert">
        <p>{documentationError(listing.error, "Não foi possível carregar a pasta.").message}</p>
        <Button variant="outline" onClick={() => void listing.refetch()}>Atualizar</Button>
      </div>}
      {!query && folderListing.isError && <div role="alert" className="text-sm">
        {documentationError(folderListing.error, "Não foi possível carregar as subpastas.").message}
        <Button variant="ghost" onClick={() => void folderListing.refetch()}>Atualizar pastas</Button>
      </div>}
      {!listing.isPending && !listing.isError && (query || folderListing.isSuccess) && !items.length && !folders.length &&
        <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          {query ? "Nenhum arquivo encontrado. Tente outro nome." : editable ? "Crie uma pasta ou envie seu primeiro arquivo." : "Esta pasta está vazia."}
        </p>}
      <ul className="divide-y rounded-md border empty:hidden">
        {folders.map((folder) => <li key={folder.id} className="flex min-w-0 items-center justify-between gap-2 p-2">
          <Link to={documentationPage(venueId, folder.id)} className="flex min-w-0 items-center gap-2 px-2 py-1 hover:underline">
            <FolderIcon aria-hidden className="h-4 w-4 shrink-0" /><span className="break-words">{folder.name}</span>
            {folder.restricted && <span className="text-xs text-muted-foreground">Restrita</span>}
          </Link>{actions({ type: "folder", entry: folder })}
        </li>)}
        {items.map((item) => <li key={item.id} className="flex min-w-0 items-center justify-between gap-2 p-2">
          <button type="button" className="flex min-w-0 items-center gap-2 px-2 py-1 text-left hover:underline" onClick={() => setPreview(item)}>
            <FileText aria-hidden className="h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{item.name}
              <span className="block text-xs text-muted-foreground">
                {documentationKindLabel(item.kind, item.mime)}
                {query && ` · ${["Documentação", ...item.path.map((folder) => folder.name)].join(" / ")}`}
                {` · ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(item.createdAt))}`}{item.author && ` · ${item.author}`}
              </span>
            </span>
          </button>{actions({ type: "item", entry: item })}
        </li>)}
      </ul>
      {!query && folderListing.hasNextPage && <Button variant="outline" disabled={folderListing.isFetchingNextPage}
        onClick={() => void folderListing.fetchNextPage()}>Carregar mais pastas</Button>}
      {listing.hasNextPage && <Button variant="outline" disabled={listing.isFetchingNextPage} onClick={() => void listing.fetchNextPage()}>
        {listing.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
      </Button>}
    </>}
    {archive.dialog}
    {selection && <ManageEntry venueId={venueId} folderId={folderId} selection={selection}
      onClose={(id) => { setSelection(undefined); if (id) navigate(documentationPage(venueId, id)); }} />}
    {preview && <FilePreview venueId={venueId} item={preview} onClose={() => setPreview(undefined)} />}
  </div>;
}

export default function VenueDocumentation() {
  const { id = "", folderId } = useParams();
  const client = useQueryClient();
  useEffect(() => () => { void client.removeQueries({ queryKey: ["venue-documentation", id] }); }, [client, id]);
  return <DashboardLayout title="Documentação">
    <DocumentationLibrary key={`${id}:${folderId ?? ""}`} venueId={id} folderId={folderId ?? null} />
  </DashboardLayout>;
}
