import { notifyError } from "@/lib/user-feedback";

export function useErrorHandler() {
  const handleError = (error: unknown) => {
    notifyError(error);
  };

  return { handleError };
}
