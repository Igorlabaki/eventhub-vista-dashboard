import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { notifyError } from "@/lib/user-feedback";

export function ErrorFeedback({ error, fallback, onRetry, retryLabel = "Tentar novamente" }: {
  error?: unknown;
  fallback: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const last = useRef<{ error: unknown; fallback: string }>();

  useEffect(() => {
    if (last.current?.error === error && last.current?.fallback === fallback) return;
    last.current = { error, fallback };
    notifyError(error, { fallback });
  }, [error, fallback]);

  if (!onRetry) return null;
  return <Button type="button" variant="outline" onClick={onRetry}>{retryLabel}</Button>;
}
