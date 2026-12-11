import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "@/components/ui/use-toast";

/**
 * Handles redirect from backend after Google Calendar OAuth callback.
 * When URL has google_calendar=connected or google_calendar=error, shows toast and clears params.
 */
export function GoogleCalendarRedirectHandler() {
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const status = searchParams.get("google_calendar");
    if (status === "connected") {
      notifySuccess({ title: "Google Calendar conectado", description: "Seus eventos serão sincronizados com o Google Calendar." });
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("google_calendar");
        next.delete("organizationId");
        return next;
      }, { replace: true });
    }
    if (status === "error") {
      const msg =
        searchParams.get("message") ?? "Erro ao conectar Google Calendar.";
      notifyError(undefined, { fallback: "Não foi possível concluir. Tente novamente." });
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("google_calendar");
        next.delete("message");
        return next;
      }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return null;
}
