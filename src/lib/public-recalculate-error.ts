import { userFacingError } from "@/lib/user-feedback";

const FALLBACK_MESSAGE = "Não foi possível recalcular. Tente de novo.";

export function recalculateFailureMessage(error: unknown) {
  return userFacingError(error, FALLBACK_MESSAGE).description;
}
