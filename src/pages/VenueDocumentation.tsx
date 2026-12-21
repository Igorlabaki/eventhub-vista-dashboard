import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Folder as FolderIcon, FolderPlus, LockKeyhole, Search, Trash2, Upload, MoreHorizontal } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { FolderBrowser, MemberPicker } from "@/components/documentation/ArchiveDialog";
import { useArchiveOffer } from "@/components/documentation/useArchiveOffer";
import {
  documentationApi, documentationError, documentationKindLabel, documentationPage, useDocumentation, useDocumentationFolders,
  type DocumentationSort, type DocumentationSummary, type Entries, type FileFormat, type Folder, type Item,
  type Members, type TrashEntry, type TrashPage,
} from "@/components/documentation/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/axios";
import { notifySuccess } from "@/lib/user-feedback";

type Row = { type: "folder"; entry: Folder } | { type: "item"; entry: Item };
type Action = "new" | "rename" | "move" | "remove" | "audience" | "restore";
type Selection = { action: Action; row?: Row; trash?: TrashEntry };
const titles: Record<Action, string> = {
  new: "Nova pasta", rename: "Renomear", move: "Mover para outra pasta",
  remove: "Remover da pasta?", audience: "Acesso à pasta", restore: "Restaurar",
};

type TypeFilter = "all" | "folders" | FileFormat;
const typeLabels: Record<TypeFilter, string> = {
  all: "Todos os tipos", folders: "Pastas", pdf: "PDF", image: "Imagem", xml: "XML", other: "Outros arquivos",
};
const sortLabels: Record<DocumentationSort, string> = { recent: "Mais recentes", oldest: "Mais antigos", name: "Nome de A a Z" };
const summaryCards = [
  { key: "folders", label: "Pastas", icon: FolderIcon, color: "bg-indigo-100 text-indigo-600" },
  { key: "files", label: "Arquivos", icon: FileText, color: "bg-sky-100 text-sky-600" },
  { key: "restrictedFolders", label: "Pastas restritas", icon: LockKeyhole, color: "bg-violet-100 text-violet-600" },
] as const;
const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });
const numberFormat = new Intl.NumberFormat("pt-BR");
const filterControl = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function EntryType({ label }: { label: string }) {
  return <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{label}</span>;
}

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
  const [type, setType] = useState<TypeFilter>("all");
  const [sort, setSort] = useState<DocumentationSort>("recent");
  const [trashOpen, setTrashOpen] = useState(false);
  const [selection, setSelection] = useState<Selection>();
  const [preview, setPreview] = useState<Item>();
  const [uploadError, setUploadError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const base = documentationApi(venueId);
  const showFiles = type !== "folders" && !trashOpen;
  const showFolders = !trashOpen && (type === "folders" || (type === "all" && !query));
  const format = type === "all" || type === "folders" ? undefined : type;
  const filtered = Boolean(query || type !== "all");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  const summary = useQuery({
    queryKey: [...access.scope, "summary", folderId], enabled: Boolean(access.capabilities) && !trashOpen,
    queryFn: async ({ signal }) => (await api.get<DocumentationSummary>(`${base}/summary`, {
      params: { folderId: folderId ?? undefined }, signal,
    })).data,
  });
  const listing = useInfiniteQuery({
    queryKey: [...access.scope, "entries", folderId, query, format, sort], enabled: Boolean(access.capabilities) && showFiles, initialPageParam: "",
    queryFn: async ({ pageParam, signal }) => (await api.get<Entries>(`${base}/entries`, {
      params: { folderId: folderId ?? undefined, q: query, format, sort, cursor: pageParam || undefined }, signal,
    })).data,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const folderListing = useDocumentationFolders(venueId, folderId, showFolders, { sort, q: type === "folders" ? query : "" });
  const trash = useInfiniteQuery({
    queryKey: [...access.scope, "trash"], enabled: trashOpen && access.capabilities?.manage === true, initialPageParam: "",
    queryFn: async ({ pageParam, signal }) => (await api.get<TrashPage>(`${base}/trash`, {
      params: { cursor: pageParam || undefined }, signal,
    })).data,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const trashEntries = trash.data?.pages.flatMap((page) => page.entries) ?? [];
  const breadcrumbs = (showFiles ? listing.data?.pages[0]?.breadcrumbs : folderListing.data?.pages[0]?.breadcrumbs) ?? [];
  const items = showFiles ? listing.data?.pages.flatMap((section) => section.items) ?? [] : [];
  const folders = showFolders ? folderListing.data?.pages.flatMap((section) => section.folders) ?? [] : [];
  const editable = Boolean(access.capabilities?.edit);
  const uploadAllowed = editable && !trashOpen;
  const manage = Boolean(access.capabilities?.manage);
  const loading = (showFolders && folderListing.isPending) || (showFiles && listing.isPending);
  const empty = (!showFolders || folderListing.isSuccess) && (!showFiles || listing.isSuccess) && !folders.length && !items.length;

  function clearFilters() {
    setSearch("");
    setQuery("");
    setType("all");
    setSort("recent");
  }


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
    {!trashOpen && <>
      <dl aria-label="Indicadores da pasta" className="grid gap-3 sm:grid-cols-3">
        {summaryCards.map(({ key, label, icon: Icon, color }) => <div key={key}
          className="flex min-w-0 items-center gap-3 rounded-2xl border bg-white px-4 py-3">
          <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl " + color}>
            <Icon aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {summary.isPending ? <Skeleton aria-label="Carregando indicador" className="my-1 h-6 w-10" />
                : summary.data ? numberFormat.format(summary.data[key]) : "—"}
            </dd>
          </div>
        </div>)}
      </dl>
      {summary.isError && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>Não foi possível atualizar os indicadores.</span>
        <Button variant="ghost" size="sm" onClick={() => void summary.refetch()}>Tentar novamente</Button>
      </div>}
      <form aria-label="Filtros da Documentação"
        className="flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-4"
        onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
        <div className="flex min-w-0 flex-[1_1_32rem] flex-wrap items-center gap-3">
          <div className="relative w-full min-w-0 lg:w-auto lg:flex-[2]">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input type="search" aria-label={type === "folders" ? "Buscar subpastas pelo nome" : "Buscar arquivos pelo nome"}
              placeholder={type === "folders" ? "Buscar subpastas pelo nome" : "Buscar pelo nome"}
              value={search} maxLength={120} className="pl-9"
              onChange={(event) => { setSearch(event.target.value); if (!event.target.value) setQuery(""); }} />
          </div>
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
            <select aria-label="Tipo" className={filterControl} value={type} onChange={(event) => {
              setType(event.target.value as TypeFilter); setQuery(search.trim());
            }}>
              {Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <select aria-label="Ordenação" className={filterControl} value={sort} onChange={(event) => {
              setSort(event.target.value as DocumentationSort); setQuery(search.trim());
            }}>
              {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <Button type="button" variant="ghost" onClick={clearFilters}>Limpar</Button>
        </div>
        {(editable || manage) && <div className="flex min-w-0 flex-wrap items-center gap-2 sm:ml-auto sm:justify-end">
          {editable && <>
            <Button type="button" variant="outline" onClick={() => setSelection({ action: "new" })}>
              <FolderPlus aria-hidden="true" />Nova pasta
            </Button>
            <Button type="button" onClick={() => input.current?.click()}>
              <Upload aria-hidden="true" />Enviar arquivos
            </Button>
            <input ref={input} type="file" multiple className="hidden" accept=".pdf,.xml,.jpg,.jpeg,.png,.webp"
              onChange={(event) => { filesSelected(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
          </>}
          {manage && <Button type="button" variant="outline" onClick={() => setTrashOpen(true)}>
            <Trash2 aria-hidden="true" />Lixeira
          </Button>}
        </div>}
      </form>
    </>}
    {uploadError && <p role="alert">{uploadError}</p>}
    <section aria-label={trashOpen ? "Lixeira" : "Arquivos e pastas"} className="min-w-0 overflow-hidden rounded-2xl border bg-white">
      {(!trashOpen ? folderId : manage) && <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        {!trashOpen && <nav aria-label="Caminho da pasta" className="flex min-w-0 flex-wrap gap-2 break-words text-sm">
          <Link to={documentationPage(venueId)} className="text-primary hover:underline">Documentação</Link>
          {breadcrumbs.map((folder) => <span key={folder.id} className="min-w-0">
            <span aria-hidden="true" className="pr-2 text-muted-foreground">/</span>
            {folder.id === folderId ? <span aria-current="location">{folder.name}</span>
              : <Link to={documentationPage(venueId, folder.id)} className="text-primary hover:underline">{folder.name}</Link>}
          </span>)}
        </nav>}
        {trashOpen && <Button className="ml-auto" variant="outline" size="sm" onClick={() => setTrashOpen(false)}>
          Voltar aos arquivos
        </Button>}
      </div>}
      {trashOpen ? <div className="divide-y">
        {trash.isPending && <p role="status" className="p-5 text-sm">Carregando itens da lixeira…</p>}
        {trash.isError && <div role="alert" className="space-y-2 p-5 text-sm">
          <p>{documentationError(trash.error, "Não foi possível abrir a lixeira.").message}</p>
          <Button variant="outline" size="sm" onClick={() => void trash.refetch()}>Tentar novamente</Button>
        </div>}
        {trash.isSuccess && !trashEntries.length && <p className="p-5 text-sm text-muted-foreground">A lixeira está vazia.</p>}
        {trashEntries.map((entry) => <div key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="min-w-0 break-words text-sm font-medium">{entry.name}
            <span className="block text-xs font-normal text-muted-foreground">
              {entry.type === "folder" ? "Pasta" : "Arquivo"}
              {entry.path?.length ? " · " + ["Documentação", ...entry.path.map((folder) => folder.name)].join(" / ") : ""}
              {entry.deletedAt ? " · " + dateFormat.format(new Date(entry.deletedAt)) : ""}
            </span>
          </span>
          <Button size="sm" variant="outline" onClick={() => setSelection({ action: "restore", trash: entry })}>Restaurar</Button>
        </div>)}
        {trash.hasNextPage && <div className="p-4"><Button variant="outline" disabled={trash.isFetchingNextPage}
          onClick={() => void trash.fetchNextPage()}>{trash.isFetchingNextPage ? "Carregando…" : "Carregar mais"}</Button></div>}
      </div> : <>
        {loading && <p role="status" className="p-5 text-sm text-muted-foreground">Carregando pastas e arquivos…</p>}
        {showFolders && folderListing.isError && <div role="alert" className="space-y-2 p-5 text-sm">
          <p>{documentationError(folderListing.error, "Não foi possível carregar as pastas.").message}</p>
          <Button variant="outline" size="sm" onClick={() => void folderListing.refetch()}>Atualizar pastas</Button>
        </div>}
        {showFiles && listing.isError && <div role="alert" className="space-y-2 p-5 text-sm">
          <p>{documentationError(listing.error, "Não foi possível carregar os arquivos.").message}</p>
          <Button variant="outline" size="sm" onClick={() => void listing.refetch()}>Atualizar arquivos</Button>
        </div>}
        {empty && <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
          <FolderIcon aria-hidden="true" className="h-7 w-7 text-indigo-500" />
          <p className="text-sm font-medium">{filtered ? "Nenhum item encontrado." : "Esta pasta está vazia."}</p>
          {filtered ? <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button>
            : editable && <p className="text-sm text-muted-foreground">Crie uma pasta ou envie seu primeiro arquivo.</p>}
        </div>}
        {(folders.length > 0 || items.length > 0) && <table className="w-full table-fixed text-sm">
          <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5">Nome</th>
              <th scope="col" className="hidden w-24 px-2 py-2.5 md:table-cell">Tipo</th>
              <th scope="col" className="hidden w-28 px-2 py-2.5 md:table-cell">Criado em</th>
              <th scope="col" className="w-16 px-2 py-2.5 text-center">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {folders.map((folder) => <tr key={folder.id}>
              <td className="px-4 py-2.5">
                <Link to={documentationPage(venueId, folder.id)} className="flex min-w-0 items-center gap-3 hover:underline">
                  <FolderIcon aria-hidden="true" className="h-5 w-5 shrink-0 text-amber-600" />
                  <span className="min-w-0 break-words font-medium">{folder.name}
                    {folder.restricted && <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                      <LockKeyhole aria-hidden="true" className="h-3 w-3" />Restrita
                    </span>}
                    <span className="block text-xs font-normal text-muted-foreground md:hidden">Pasta · {dateFormat.format(new Date(folder.createdAt))}</span>
                  </span>
                </Link>
              </td>
              <td className="hidden px-2 md:table-cell"><EntryType label="Pasta" /></td>
              <td className="hidden px-2 text-muted-foreground md:table-cell">{dateFormat.format(new Date(folder.createdAt))}</td>
              <td className="px-2 text-center">{actions({ type: "folder", entry: folder })}</td>
            </tr>)}
            {items.map((item) => {
              const formatLabel = item.format === "other" ? "Arquivo" : item.format ? typeLabels[item.format] : documentationKindLabel(undefined, item.mime);
              const origin = documentationKindLabel(item.kind, item.mime);
              const date = dateFormat.format(new Date(item.createdAt));
              return <tr key={item.id}>
                <td className="px-4 py-2.5">
                  <button type="button" className="flex w-full min-w-0 items-center gap-3 text-left hover:underline" onClick={() => setPreview(item)}>
                    <FileText aria-hidden="true" className="h-5 w-5 shrink-0 text-indigo-600" />
                    <span className="min-w-0 break-words font-medium">{item.name}
                      {(origin !== formatLabel || query || item.author) && <span className="block text-xs font-normal text-muted-foreground">
                        {[origin !== formatLabel ? origin : "", query ? ["Documentação", ...item.path.map((folder) => folder.name)].join(" / ") : "", item.author].filter(Boolean).join(" · ")}
                      </span>}
                      <span className="block text-xs font-normal text-muted-foreground md:hidden">{formatLabel} · {date}</span>
                    </span>
                  </button>
                </td>
                <td className="hidden px-2 md:table-cell"><EntryType label={formatLabel} /></td>
                <td className="hidden px-2 text-muted-foreground md:table-cell">{date}</td>
                <td className="px-2 text-center">{actions({ type: "item", entry: item })}</td>
              </tr>;
            })}
          </tbody>
        </table>}
        {((showFolders && folderListing.hasNextPage) || (showFiles && listing.hasNextPage)) &&
          <div className="flex flex-wrap gap-2 border-t p-4">
            {showFolders && folderListing.hasNextPage && <Button variant="outline" disabled={folderListing.isFetchingNextPage}
              onClick={() => void folderListing.fetchNextPage()}>{folderListing.isFetchingNextPage ? "Carregando…" : "Carregar mais pastas"}</Button>}
            {showFiles && listing.hasNextPage && <Button variant="outline" disabled={listing.isFetchingNextPage}
              onClick={() => void listing.fetchNextPage()}>{listing.isFetchingNextPage ? "Carregando…" : "Carregar mais arquivos"}</Button>}
          </div>}
      </>}
    </section>
    {archive.dialog}
    {selection && <ManageEntry venueId={venueId} folderId={folderId} selection={selection}
      onClose={(id) => { setSelection(undefined); if (id) navigate(documentationPage(venueId, id)); }} />}
    {preview && <FilePreview venueId={venueId} item={preview} onClose={() => setPreview(undefined)} />}
  </div>;
}

export default function VenueDocumentation() {
  const { id = "", folderId } = useParams();
  const client = useQueryClient();
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Documentação | EventHub";
    return () => { document.title = previousTitle; };
  }, []);
  useEffect(() => () => { void client.removeQueries({ queryKey: ["venue-documentation", id] }); }, [client, id]);
  return <DashboardLayout>
    <h1 className="sr-only">Documentação</h1>
    <DocumentationLibrary key={`${id}:${folderId ?? ""}`} venueId={id} folderId={folderId ?? null} />
  </DashboardLayout>;
}
