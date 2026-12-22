import { showSuccessToast } from "@/components/ui/success-toast";
import { toast } from "@/hooks/use-toast";

const DEFAULT_FALLBACK = "Não foi possível concluir. Tente novamente.";
const OFFLINE = "Sem conexão. Verifique a internet e tente novamente.";
const SERVER = "O serviço não respondeu. Tente novamente.";
const FORBIDDEN = "Você não tem permissão para esta ação.";
const NOT_FOUND = "Não encontramos o que você pediu.";
const CONFLICT = "Esse registro entrou em conflito. Atualize a página e tente novamente.";

const READY_MARKERS = [
  "nao ",
  "não",
  "voce",
  "você",
  "possivel",
  "possível",
  "tente",
  "invalido",
  "inválido",
  "informe",
  "selecione",
  "obrigatorio",
  "obrigatório",
  "já ",
  "ja ",
];

export interface UserFacingError {
  title?: string;
  description: string;
}

export interface NotifySuccessInput {
  title?: string;
  description?: string;
  duration?: number;
}

export interface NotifyErrorOptions {
  title?: string;
  fallback?: string;
  duration?: number;
}

export function looksReady(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 1 || trimmed.length > 140) return false;
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return false;
  const lower = trimmed.toLowerCase();
  if (lower === "erro" || lower === "sucesso" || lower === "error" || lower === "success") return false;
  if (["status code", "exception", "error:", "undefined", " at "].some((token) => lower.includes(token))) return false;
  if (/[áàâãéêíóôõúç]/i.test(trimmed)) return true;
  return READY_MARKERS.some((marker) => lower.includes(marker));
}

function readyTitle(title: unknown): string | undefined {
  return typeof title === "string" && looksReady(title) ? title.trim() : undefined;
}

function readError(error: unknown) {
  if (typeof error === "string") {
    return { apiMessage: error, hasResponse: false, transportMessage: error, code: undefined as string | undefined, status: undefined as number | undefined, apiTitle: undefined as unknown };
  }
  if (!error || typeof error !== "object") {
    return { apiMessage: undefined as string | undefined, hasResponse: false, transportMessage: undefined as string | undefined, code: undefined as string | undefined, status: undefined as number | undefined, apiTitle: undefined as unknown };
  }
  const record = error as {
    message?: unknown;
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
    title?: unknown;
    response?: { status?: unknown; data?: { message?: unknown; title?: unknown } };
  };
  const response = record.response;
  const status = typeof response?.status === "number"
    ? response.status
    : typeof record.statusCode === "number"
      ? record.statusCode
      : typeof record.status === "number"
        ? record.status
        : undefined;
  const dataMessage = response?.data?.message;
  const ownMessage = typeof record.message === "string" ? record.message : undefined;
  const apiMessage = typeof dataMessage === "string"
    ? dataMessage
    : response
      ? undefined
      : ownMessage;
  return {
    apiMessage,
    hasResponse: response !== undefined || typeof record.statusCode === "number",
    transportMessage: ownMessage,
    code: typeof record.code === "string" ? record.code : undefined,
    status,
    apiTitle: response?.data?.title ?? record.title,
  };
}

function isOffline(info: ReturnType<typeof readError>) {
  if (info.hasResponse && info.status !== undefined) return false;
  const transport = info.transportMessage?.toLowerCase() ?? "";
  return info.code === "ERR_NETWORK"
    || info.code === "ECONNABORTED"
    || transport === "network error"
    || transport.includes("timeout")
    || transport.includes("network error");
}

export function userFacingError(error: unknown, fallback: string): UserFacingError {
  const info = readError(error);
  const phrase = info.apiMessage?.trim();
  if (phrase && looksReady(phrase)) {
    return { title: readyTitle(info.apiTitle), description: phrase };
  }
  if (isOffline(info)) return { description: OFFLINE };
  if (info.status !== undefined && info.status >= 500) return { description: SERVER };
  if (info.status === 403) return { description: FORBIDDEN };
  if (info.status === 404) return { description: NOT_FOUND };
  if (info.status === 409) return { description: CONFLICT };
  return { title: readyTitle(info.apiTitle), description: fallback };
}

export function notifySuccess({ title, description, duration }: NotifySuccessInput) {
  const message = description?.trim() || title?.trim();
  if (!message) return;
  showSuccessToast({ title: description?.trim() ? title : undefined, description: message, duration });
}

export function notifyError(error: unknown, options: NotifyErrorOptions = {}) {
  const facing = userFacingError(error, options.fallback?.trim() || DEFAULT_FALLBACK);
  toast({
    title: facing.title ?? readyTitle(options.title),
    description: facing.description,
    variant: "destructive",
    duration: options.duration ?? 3500,
  });
}
