import { ErrorFeedback } from "@/components/ui/error-feedback";
import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/axios";
import {
  documentationApi, documentationError, documentationPage, uploadDocumentation, useDocumentation, useDocumentationFolders,
  type Contract, type Destination, type Members, type NewFolder, type SaveResult, type Source, type UploadCommand,
} from "./api";

export type ArchiveOffer = {
  sources: Source[];
  origin: "Documento salvo no orçamento." | "Comprovante salvo no pagamento." | "Anexo salvo na tarefa." | "Arquivos de cardápio enviados.";
} | {
  files: File[];
  contract?: Contract;
  startIn?: string | null;
};

export function FolderBrowser({ venueId, folderId, onChange }: {
  venueId: string; folderId: string | null; onChange: (id: string | null) => void;
}) {
  const list = useDocumentationFolders(venueId, folderId);
  if (list.isPending) return <ContentSkeleton label="Carregando pastas…" blocks={["h-10","h-10","h-10"]} />;
  if (list.isError) return <ErrorFeedback error={list.error} fallback="Não foi possível carregar as pastas." onRetry={() => void list.refetch()} />;
  const folders = list.data?.pages.flatMap((page) => page.folders) ?? [];
  return <div className="space-y-2">
    <nav aria-label="Caminho da pasta" className="flex flex-wrap items-center gap-1 text-sm">
      <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>Documentação</Button>
      {list.data?.pages[0]?.breadcrumbs.map((folder) => <span key={folder.id} className="inline-flex items-center">
        <span aria-hidden="true">/</span>
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange(folder.id)}>{folder.name}</Button>
      </span>)}
    </nav>
    <ul className="max-h-44 overflow-auto rounded-md border">
      {!folders.length && <li className="px-3 py-2 text-sm text-muted-foreground">Nenhuma subpasta aqui.</li>}
      {folders.map((folder) => <li key={folder.id} className="border-b last:border-b-0">
        <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => onChange(folder.id)}>
          {folder.name}{folder.restricted && <span className="pl-2 text-xs text-muted-foreground">Restrita</span>}
        </button>
      </li>)}
    </ul>
    {list.hasNextPage && <Button type="button" variant="outline" size="sm" disabled={list.isFetchingNextPage}
      onClick={() => void list.fetchNextPage()}>Mais pastas</Button>}
  </div>;
}

export function MemberPicker({ venueId, folderId, value, onChange }: {
  venueId: string; folderId?: string; value: string[]; onChange: (ids: string[]) => void;
}) {
  const access = useDocumentation(venueId);
  const list = useQuery({
    queryKey: [...access.scope, "members", folderId], enabled: access.capabilities?.manage === true,
    queryFn: async ({ signal }) => (await api.get<Members>(`${documentationApi(venueId)}/members`, {
      params: { folderId }, signal,
    })).data,
  });
  if (!access.capabilities?.manage) return <p className="text-sm text-muted-foreground">A pasta restrita começa com acesso apenas para você.</p>;
  if (list.isPending) return <ContentSkeleton label="Carregando equipe…" blocks={["h-9","h-9","h-9"]} />;
  if (list.isError) return <ErrorFeedback error={list.error} fallback="Não foi possível carregar a equipe." onRetry={() => void list.refetch()} />;
  return <fieldset className="max-h-32 space-y-1 overflow-auto rounded-md border p-2 text-sm">
    <legend className="px-1">Pessoas com acesso à pasta</legend>
    <p className="text-xs text-muted-foreground">Você mantém acesso à pasta. As permissões de cada arquivo continuam valendo.</p>
    {list.data?.members.map((member) => <label className="flex items-center gap-2" key={member.id}>
      <input type="checkbox" checked={value.includes(member.id)}
        onChange={(event) => onChange(event.target.checked ? [...value, member.id] : value.filter((id) => id !== member.id))} />
      {member.name}
    </label>)}
  </fieldset>;
}

type Job = {
  file: File;
  key: string;
  name: string;
  extension: string;
  signature?: string;
  progress: number;
  status: "waiting" | "uploading" | "saved" | "failed" | "skipped";
  message?: string;
  nameTaken?: boolean;
  unconfirmed?: UploadCommand;
};
type Step = "offer" | "choose" | "new" | "done";

function createJob(file: File): Job {
  const dot = file.name.lastIndexOf(".");
  const hasExtension = dot > 0 && dot < file.name.length - 1;
  return {
    file, key: crypto.randomUUID(), progress: 0, status: "waiting",
    name: hasExtension ? file.name.slice(0, dot) : file.name,
    extension: hasExtension ? file.name.slice(dot) : "",
  };
}

function uploadName(job: Job) {
  const name = job.name + job.extension;
  return name === job.file.name ? name : job.name.trim() + job.extension;
}

function nameError(job: Job) {
  if (!job.name.trim()) return "Informe o nome do arquivo.";
  const name = uploadName(job).normalize("NFC").trim();
  // Match the upload API's filename validation.
  // eslint-disable-next-line no-control-regex
  if (name.length > 180 || /[\u0000-\u001f\u007f/\\]/u.test(name) || name === "." || name === "..") {
    return "Use um nome de arquivo com até 180 caracteres e sem barras ou caracteres de controle.";
  }
}

export function ArchiveDialog({ venueId, offer, onClose }: { venueId: string; offer: ArchiveOffer; onClose: () => void }) {
  const isSource = "sources" in offer;
  const isContract = !isSource && Boolean(offer.contract);
  const directUpload = !isSource && !isContract;
  const [step, setStep] = useState<Step>(directUpload ? "choose" : "offer");
  const [folderId, setFolderId] = useState<string | null>(!isSource ? offer.startIn ?? null : null);
  const [name, setName] = useState("");
  const [restricted, setRestricted] = useState(isContract || (isSource && offer.sources.some((source) =>
    source.restricted || source.kind === "PAYMENT_RECEIPT" || source.kind === "TASK_EXPENSE_RECEIPT")));
  const [members, setMembers] = useState<string[]>([]);
  const [jobs, setJobs] = useState<Job[]>(() => !isSource ? offer.files.map(createJob) : []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [collision, setCollision] = useState(false);
  const [savedFolder, setSavedFolder] = useState<string | null>();
  const [succeeded, setSucceeded] = useState(0);
  const [excludedSources, setExcludedSources] = useState<string[]>([]);
  const submission = useRef<{ signature: string; key: string }>();
  const saveLock = useRef(false);
  const access = useDocumentation(venueId);
  const queryClient = useQueryClient();
  const base = documentationApi(venueId);
  const sourceCount = isSource ? offer.sources.length : offer.files.length;
  const sources = useQuery({
    queryKey: [...access.scope, "sources", isSource ? offer.sources : null],
    enabled: isSource && (step === "choose" || step === "new"), retry: false,
    queryFn: async ({ signal }) => isSource
      ? (await api.post<{ sources: Source[]; unavailable: number }>(`${base}/sources`, { sources: offer.sources }, { signal })).data
      : { sources: [], unavailable: 0 },
  });
  const selectedSources = sources.data?.sources.filter((source) => !excludedSources.includes(source.id)) ?? [];
  const readyFiles = jobs.filter((job) => job.status !== "skipped");
  const pendingFiles = readyFiles.filter((job) => job.status !== "saved");
  const hasUnconfirmed = directUpload && pendingFiles.some((job) => job.unconfirmed);
  const hasCollision = directUpload ? pendingFiles.some((job) => job.nameTaken) : collision;
  const checkDestination = useQuery({
    queryKey: [...access.scope, "destination", folderId, selectedSources, isContract], retry: false,
    enabled: step === "choose" && (isContract || (isSource && selectedSources.length > 0)),
    queryFn: ({ signal }) => api.post(`${base}/destinations/validate`, {
      folderId, sources: selectedSources.length ? selectedSources : undefined, contract: isContract,
    }, { signal }),
  });

  function updateJob(index: number, change: Partial<Job>) {
    setJobs((current) => current.map((job, position) => position === index ? { ...job, ...change } : job));
  }

  function clearFileCollisions() {
    if (directUpload) setJobs((current) => current.map((job) => job.nameTaken
      ? { ...job, nameTaken: false, message: undefined } : job));
  }

  async function recover<T>(key: string, action: () => Promise<T>): Promise<T | SaveResult> {
    try { return await action(); } catch (error) {
      if (!documentationError(error, "").uncertain) throw error;
      setMessage("Estamos conferindo se o arquivo foi adicionado. Aguarde um instante.");
      const response = await api.get<{ status: string; result?: SaveResult }>(`${base}/operations/${key}`).catch(() => null);
      if (response?.data.result) return response.data.result;
      if (response?.data.status === "pending") {
        const retry = await action().catch(() => null);
        if (retry) return retry;
      }
      throw error;
    }
  }

  async function save(keepBoth = false) {
    if (saveLock.current || confirmDisabled) return;
    saveLock.current = true;
    setBusy(true);
    setCollision(false);
    setMessage("");
    let count = succeeded;
    let alreadyLinked = false;
    let destination: Destination = { folderId };
    if (step === "new") {
      const newFolder: NewFolder = { parentId: folderId, name, scope: restricted ? "RESTRICTED" : "INHERIT", memberIds: members };
      destination = { newFolder };
    }
    try {
      if (isSource) {
        if (!selectedSources.length) return;
        const body = { destination, sources: selectedSources.map(({ kind, id, version, context, label }) => ({ kind, id, version, context, label })), keepBoth };
        const signature = JSON.stringify(body);
        if (submission.current?.signature !== signature) submission.current = { signature, key: crypto.randomUUID() };
        const key = submission.current.key;
        const result = await recover(key, async () => (await api.post<SaveResult>(`${base}/links`, body, {
          headers: { "Idempotency-Key": key },
        })).data);
        count = result.items.length;
        setSucceeded(count);
        alreadyLinked = result.items.every((item) => item.alreadyLinked);
        setSavedFolder(result.folderId);
      } else {
        for (const [index, job] of jobs.entries()) {
          if (job.status === "saved" || job.status === "skipped") continue;
          const command: UploadCommand = job.unconfirmed ?? {
            destination,
            keepBoth: directUpload ? keepBoth && !!job.nameTaken : keepBoth,
            contract: offer.contract,
            name: directUpload ? uploadName(job) : undefined,
          };
          const signature = JSON.stringify(command);
          const key = job.signature && job.signature !== signature ? crypto.randomUUID() : job.key;
          updateJob(index, { status: "uploading", key, signature, message: undefined, nameTaken: false });
          try {
            const result = await recover(key, () => uploadDocumentation(venueId, key, job.file, command,
              (progress) => updateJob(index, { progress })));
            count++;
            setMessage("");
            setSucceeded(count);
            setSavedFolder(result.folderId);
            updateJob(index, { status: "saved", progress: 100, unconfirmed: undefined });
            if ("newFolder" in destination) {
              destination = { folderId: result.folderId };
              setFolderId(result.folderId);
              setStep("choose");
            }
          } catch (error) {
            const issue = documentationError(error, isContract
              ? "O PDF foi gerado para download. Não conseguimos adicioná-lo à pasta. Tente novamente."
              : "Não foi possível guardar o arquivo. Tente novamente.");
            updateJob(index, {
              status: "failed", message: issue.message, nameTaken: issue.code === "FILE_NAME_TAKEN",
              unconfirmed: directUpload && issue.uncertain ? command : undefined,
            });
            if (issue.code === "OPERATION_CONFLICT") updateJob(index, { key: crypto.randomUUID(), signature: undefined });
            if (!directUpload && issue.code === "FILE_NAME_TAKEN") setCollision(true);
            if ("newFolder" in destination) break;
          }
        }
      }
      setMessage("");
      if (count === (isSource ? selectedSources.length : readyFiles.length)) {
        setStep("done");
        const unavailable = sources.data?.unavailable ?? 0;
        if (unavailable) {
          notifyError(undefined, { fallback: `${count} arquivo(s) adicionado(s). ${unavailable} indisponível(is).` });
        } else {
          const description = alreadyLinked ? "Os arquivos selecionados já estão na pasta."
            : count === 1 ? "Arquivo adicionado à Documentação." : "Arquivos adicionados à Documentação.";
          notifySuccess({ description });
        }
      } else if (!isSource) {
        notifyError(undefined, { fallback: `${count} arquivo(s) adicionado(s). ${readyFiles.length - count} precisam de atenção.` });
      }
      if (count) void queryClient.invalidateQueries({ queryKey: access.scope });
    } catch (error) {
      const issue = documentationError(error, isSource
        ? "O arquivo foi salvo na origem. Não conseguimos adicioná-lo à pasta. Tente novamente."
        : isContract ? "O PDF foi gerado para download. Não conseguimos adicioná-lo à pasta. Tente novamente."
        : "Não foi possível adicionar o arquivo. Tente novamente.");
      if (issue.code === "OPERATION_CONFLICT") submission.current = undefined;
      if (issue.code === "FILE_NAME_TAKEN") setCollision(true);
      setMessage("");
      notifyError(undefined, { fallback: isSource ? `${offer.origin} ${issue.message}` : issue.message });
    } finally {
      setBusy(false);
      saveLock.current = false;
    }
  }

  const confirmDisabled = busy || (isSource ? !selectedSources.length : !readyFiles.length) ||
    (directUpload && pendingFiles.some((job) => nameError(job))) ||
    (step === "new" && !name.trim()) ||
    (step === "choose" && (isSource || isContract) && !checkDestination.isSuccess);
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent className={directUpload ? "max-h-[90dvh] overflow-y-auto sm:max-w-xl" : "max-h-[90dvh] overflow-y-auto"}>
      <DialogTitle>{step === "offer"
        ? (sourceCount > 1 ? "Quer adicionar estes arquivos a uma pasta da Documentação?" : "Quer adicionar este arquivo a uma pasta da Documentação?")
        : step === "done" ? "Documentação" : step === "new" ? "Criar nova pasta" : "Escolher pasta"}</DialogTitle>
      <DialogDescription>{step === "done" ? "Abra a pasta para consultar os arquivos." : isSource ? offer.origin
        : isContract ? "PDF gerado para download." : "Escolha onde guardar os arquivos selecionados."}</DialogDescription>
      {step === "offer" && <div className="flex flex-wrap gap-2">
        <Button onClick={() => setStep("choose")}>Escolher pasta</Button>
        <Button variant="outline" onClick={() => setStep("new")}>Criar nova pasta</Button>
        <Button variant="ghost" onClick={onClose}>Agora não</Button>
      </div>}
      {(step === "choose" || step === "new") && <>
        <fieldset disabled={busy || hasUnconfirmed} className="space-y-3">
          <FolderBrowser venueId={venueId} folderId={folderId} onChange={(id) => {
            if (id !== folderId) clearFileCollisions();
            setFolderId(id);
            setMessage("");
          }} />
          {step === "new" && <>
            <label className="block space-y-1 text-sm">Nome da pasta
              <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={restricted} onChange={(event) => setRestricted(event.target.checked)} /> Pasta restrita
            </label>
            {restricted && <MemberPicker venueId={venueId} value={members} onChange={setMembers} />}
          </>}
        </fieldset>
        {isSource && sources.isError && <ErrorFeedback error={sources.error} fallback="Não foi possível localizar o arquivo salvo." onRetry={() => void sources.refetch()} />}
        {!!sources.data?.unavailable && <p role="status" className="text-sm">
          {sources.data.unavailable} arquivo(s) indisponível(is). Você pode adicionar os arquivos que continuam disponíveis.
        </p>}
        {isSource && sourceCount > 1 && !!sources.data?.sources.length &&
          <fieldset disabled={busy} className="max-h-28 space-y-1 overflow-auto text-sm">
            <legend>Arquivos para adicionar</legend>
            {sources.data.sources.map((source) => <label key={`${source.kind}:${source.id}`} className="flex items-center gap-2">
              <input type="checkbox" checked={!excludedSources.includes(source.id)}
                onChange={(event) => setExcludedSources(event.target.checked
                  ? excludedSources.filter((id) => id !== source.id) : [...excludedSources, source.id])} />
              {source.name}
            </label>)}
          </fieldset>}
        {step === "choose" && checkDestination.isError &&
          <ErrorFeedback error={checkDestination.error} fallback="Não foi possível verificar a pasta." onRetry={() => void checkDestination.refetch()} />}
        {!isSource && <div className="space-y-2">
          {directUpload && <h3 className="text-sm font-medium">Nome dos documentos</h3>}
          <ul className="space-y-2 text-sm" aria-label={directUpload ? "Documentos selecionados" : "Progresso dos arquivos"}>
            {jobs.map((job, index) => {
              const canEdit = directUpload && job.status !== "saved" && job.status !== "skipped";
              const error = canEdit ? nameError(job) : undefined;
              const filename = directUpload ? uploadName(job) : job.file.name;
              const messageId = `document-name-message-${index}`;
              return <li key={index} className="space-y-1">
                {canEdit ? <div className="flex items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
                  <FileText aria-hidden="true" className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
                  <Input
                    aria-label={`Nome do documento ${index + 1}, ${job.file.name}`}
                    aria-invalid={Boolean(error || job.nameTaken)}
                    aria-describedby={error || job.message || job.extension ? messageId : undefined}
                    className="min-w-0 border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    value={job.name}
                    disabled={busy || !!job.unconfirmed}
                    onChange={(event) => updateJob(index, { name: event.target.value, nameTaken: false, message: undefined })}
                  />
                  {job.extension && <span className="mr-3 max-w-[30%] truncate border-l pl-2 text-muted-foreground" title={job.extension}>{job.extension}</span>}
                </div> : <div className="break-words">{filename} {job.status === "saved" ? "· Adicionado" : job.status === "skipped" ? "· Ignorado" : ""}</div>}
                {job.status === "uploading" && <progress className="w-full" value={job.progress} max={100} aria-label={`Enviando ${filename}`} />}
                <div id={messageId}>
                  {canEdit && job.extension && <span className="sr-only">Extensão fixa {job.extension}.</span>}
                  {(error || job.message) && <p className="text-destructive">{error || job.message}</p>}
                </div>
                {job.status === "failed" && !job.unconfirmed && <Button type="button" variant="ghost" size="sm" disabled={busy}
                  onClick={() => updateJob(index, { status: "skipped", message: undefined })}>Pular</Button>}
              </li>;
            })}
          </ul>
        </div>}
        {message && <p role="status" className="text-sm">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={confirmDisabled} onClick={() => void save()}>{busy ? "Guardando…" : step === "new" ? "Criar e adicionar" : succeeded ? "Tentar novamente" : "Adicionar aqui"}</Button>
          {hasCollision && <Button variant="outline" disabled={confirmDisabled} onClick={() => void save(true)}>Manter ambos</Button>}
          {succeeded > 0 && savedFolder !== undefined && <Button variant="outline" asChild>
            <Link onClick={onClose} to={documentationPage(venueId, savedFolder)}>Abrir pasta</Link>
          </Button>}
          <Button variant="outline" disabled={busy || hasUnconfirmed} onClick={() => {
            clearFileCollisions();
            setStep(step === "new" ? "choose" : "new");
          }}>
            {step === "new" ? "Escolher pasta existente" : "Criar nova pasta"}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Agora não</Button>
        </div>
      </>}
      {step === "done" && <div className="flex flex-wrap gap-2">
        <Button asChild><Link onClick={onClose} to={documentationPage(venueId, savedFolder)}>Abrir pasta</Link></Button>
        <Button variant="outline" onClick={onClose}>Concluir</Button>
      </div>}
    </DialogContent>
  </Dialog>;
}
