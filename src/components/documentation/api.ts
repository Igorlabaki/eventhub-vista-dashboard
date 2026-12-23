import { isAxiosError } from "axios";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";

export const documentationPermissions = ["VIEW_VENUE_DOCUMENTATION", "EDIT_VENUE_DOCUMENTATION", "MANAGE_VENUE_DOCUMENTATION"];
export const documentationApi = (venueId: string) => `/venues/${encodeURIComponent(venueId)}/documentation`;
export const documentationPage = (venueId: string, folderId?: string | null) =>
  `/venue/${encodeURIComponent(venueId)}/documentation${folderId ? `/${encodeURIComponent(folderId)}` : ""}`;

export type Folder = { id: string; name: string; parentId: string | null; restricted: boolean; revision: number; createdAt: string };
export type Item = {
  id: string; name: string; revision: number; folderId: string | null; mime?: string; kind: string;
  createdAt: string; createdBy: string; author?: string; path: Folder[]; format?: FileFormat;
};
export type FileFormat = "pdf" | "image" | "xml" | "other";
export type DocumentationSort = "name" | "recent" | "oldest";
export type DocumentationSummary = { folders: number; files: number; restrictedFolders: number };
export type Capabilities = { edit: boolean; manage: boolean };
export type Entries = {
  items: Item[]; breadcrumbs: Folder[]; nextCursor: string | null; capabilities: Capabilities;
};
export type FolderList = { folders: Folder[]; breadcrumbs: Folder[]; nextCursor: string | null };
export type TrashEntry = { id: string; name: string; type: "folder" | "file"; deletedAt?: string | null; path?: Folder[] };
export type TrashPage = { entries: TrashEntry[]; nextCursor: string | null };
export type Source = {
  kind: "PROPOSAL_DOCUMENT" | "PAYMENT_RECEIPT" | "TASK_FILE" | "TASK_EXPENSE_RECEIPT" | "SERVICE_ARTWORK";
  id: string; context?: string; version?: string; name?: string; label?: string; restricted?: boolean;
};
export type NewFolder = { parentId: string | null; name: string; scope: "INHERIT" | "RESTRICTED"; memberIds?: string[] };
export type Destination = { folderId: string | null } | { newFolder: NewFolder };
export type Contract = { proposalId: string; variant: "PF" | "PJ"; generatedAt: string; generationId: string };
export type SaveResult = { folderId: string | null; items: Array<{ id: string; alreadyLinked: boolean }> };
export type Members = { selected: string[]; members: Array<{ id: string; name: string }> };

export function documentationKindLabel(kind?: string, mime?: string) {
  if (kind === "PAYMENT_RECEIPT") return "Comprovante de pagamento";
  if (kind === "TASK_EXPENSE_RECEIPT") return "Comprovante de despesa";
  if (kind === "TASK_FILE") return "Anexo de tarefa";
  if (kind === "SERVICE_ARTWORK") return "Arte de cardápio";
  if (kind === "GENERATED_CONTRACT") return "Contrato gerado";
  if (kind === "PROPOSAL_DOCUMENT") return "Documento do orçamento";
  if (mime === "application/pdf") return "PDF";
  if (mime === "application/xml") return "XML";
  if (mime?.startsWith("image/")) return "Imagem";
  return "Arquivo";
}

export function useDocumentation(venueId?: string) {
  const access = useUserVenuePermissionStore((state) => state.currentUserVenuePermission);
  const scoped = access?.venueId === venueId ? access : null;
  const rights = scoped?.permissions?.split(",").map((permission) => permission.trim()) ?? [];
  const enabled = Boolean(venueId && documentationPermissions.some((permission) => rights.includes(permission)));
  const scope = ["venue-documentation", venueId, scoped?.userOrganizationId, scoped?.permissions] as const;
  const query = useQuery({
    queryKey: [...scope, "capabilities"], enabled, retry: false, staleTime: 30_000,
    queryFn: async ({ signal }) => (await api.get<Capabilities>(`${documentationApi(venueId!)}/capabilities`, { signal })).data,
  });
  return {
    scope, enabled, loading: enabled && query.isPending,
    capabilities: enabled && !query.isError ? query.data : undefined,
    error: query.error, refresh: query.refetch,
  };
}

export function useDocumentationFolders(venueId: string, folderId: string | null, visible = true,
  options?: { sort: DocumentationSort; q: string }) {
  const access = useDocumentation(venueId);
  return useInfiniteQuery({
    queryKey: [...access.scope, "folders", folderId, options], initialPageParam: "", enabled: visible && Boolean(access.capabilities),
    queryFn: async ({ pageParam, signal }) => (await api.get<FolderList>(`${documentationApi(venueId)}/folders`, {
      params: { parentId: folderId ?? undefined, cursor: pageParam || undefined, ...options }, signal,
    })).data,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

const messages: Record<string, string> = {
  WRITE_DENIED: "Você não tem mais permissão para adicionar arquivos nesta pasta.",
  RESOURCE_UNAVAILABLE: "Este conteúdo não está disponível.",
  DESTINATION_INCOMPATIBLE: "Esta pasta não tem acesso compatível com o arquivo. Escolha outra pasta ou crie uma pasta restrita.",
  DESTINATION_CHANGED: "A pasta mudou enquanto você estava nesta tela. Atualize e escolha o destino novamente.",
  INVALID_NAME: "Dê um nome à pasta com até 120 caracteres e sem barras ou caracteres de controle.",
  FOLDER_NAME_TAKEN: "Já existe uma pasta com esse nome aqui.",
  FILE_NAME_TAKEN: "Já existe um arquivo com esse nome nesta pasta. Quer guardar os dois?",
  INVALID_FOLDER_MOVE: "Escolha outro destino. Esse movimento deixaria a estrutura de pastas inválida.",
  AUDIENCE_WOULD_EXPAND: "Esse destino daria acesso à pasta para mais pessoas. Escolha outro destino.",
  RESTORE_NAME_TAKEN: "Já existe um item com esse nome no destino. Escolha outro nome ou outra pasta.",
  SOURCE_UNAVAILABLE: "Alguns arquivos não podem mais ser restaurados. Você pode restaurar os itens disponíveis.",
  EMPTY_FILE: "O arquivo está vazio. Escolha outro.",
  UNSUPPORTED_FILE: "Encontre um PDF, uma imagem compatível ou um XML para enviar.",
  FILE_TOO_LARGE: "Este arquivo passa de 4 MB. Escolha um arquivo menor.",
  BATCH_LIMIT: "Envie até 20 arquivos por vez.",
  OPERATION_CONFLICT: "Esta tentativa já foi usada. Revise o destino e tente novamente.",
  ARCHIVE_UNAVAILABLE: "O arquivo foi salvo na origem. Não conseguimos adicioná-lo à pasta. Tente novamente.",
  SOURCE_CHANGED: "O arquivo mudou na origem. Abra o registro para adicionar a versão atual.",
  DOWNLOAD_UNAVAILABLE: "Não foi possível baixar o arquivo agora. Tente novamente.",
  UNEXPECTED_ERROR: "Não conseguimos concluir esta ação. Tente novamente em instantes.",
  PREVIEW_UNAVAILABLE: "Não foi possível abrir a prévia. Você pode baixar o arquivo.",
  CONTRACT_BLOB_UNAVAILABLE: "O PDF desta geração não está mais disponível nesta tela. Gere um novo contrato ou envie o PDF que você baixou.",
};

export function documentationError(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return { code: "", message: fallback, uncertain: false };
  const code = String(error.response?.data?.code ?? "");
  if (error.response?.status === 401) return { code, message: "Sua sessão expirou. Entre de novo para continuar.", uncertain: false };
  if (!error.response) return { code, message: "O envio foi interrompido. Você pode tentar novamente.", uncertain: true };
  return { code, message: messages[code] ?? error.response.data?.message ?? fallback, uncertain: error.response.status >= 500 };
}

export type UploadCommand = { destination: Destination; name?: string; keepBoth?: boolean; contract?: Contract };

export async function uploadDocumentation(
  venueId: string, key: string, file: File, command: UploadCommand,
  onProgress: (percentage: number) => void,
) {
  const form = new FormData();
  form.append("command", JSON.stringify({ ...command, name: command.name ?? file.name }));
  form.append("file", file, file.name);
  return (await api.post<SaveResult>(`${documentationApi(venueId)}/uploads`, form, {
    headers: { "Idempotency-Key": key, "Content-Type": "multipart/form-data" },
    onUploadProgress: ({ progress }) => { if (progress != null) onProgress(Math.min(Math.round(progress * 100), 99)); },
  })).data;
}
