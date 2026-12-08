import axios from "axios";

const FALLBACK_MESSAGE = "Não foi possível recalcular. Tente de novo.";

export function recalculateFailureMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return FALLBACK_MESSAGE;
}
