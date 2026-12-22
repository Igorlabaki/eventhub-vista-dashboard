import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useState } from "react";
import axios from "axios";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { ReviewFields } from "@/components/event-review/ReviewFields";
import { formatPeriod, reviewError, reviews, type AnswerValue, type PublicReview } from "@/components/event-review/api";
import { Button } from "@/components/ui/button";

function ResponseForm({ token, review }: { token: string; review: Extract<PublicReview, { status: "ready" }> }) {
  const [values, setValues] = useState<Record<string, AnswerValue>>({});
  const [errorId, setErrorId] = useState<string>();
  const submit = useMutation({ mutationFn: () => reviews.submitPublic(token, review.questions.flatMap(({ revisionId, type }) => {
    const value = values[revisionId];
    return value === undefined || value === "" ? [] : [{ questionRevisionId: revisionId, type, value }];
  })),
    onSuccess: () => notifySuccess({ description: "Obrigado pela avaliação!" }),
    onError: (error) => notifyError(undefined, { fallback: reviewError(error, "Não foi possível registrar sua avaliação. Tente novamente.") }),
  });
  if (axios.isAxiosError(submit.error) && submit.error.response?.status === 404) return <Unavailable />;
  return <>
    <p className="text-sm font-semibold text-primary">{review.spaceName}</p>
    <h1 className="mt-1 text-2xl font-semibold">Avalie sua experiência</h1>
    <p className="mb-5 text-sm text-muted-foreground">{review.eventLabel} · {formatPeriod(review.startDay, review.endDay)}</p>
    <form className="space-y-4" noValidate onSubmit={(event) => {
      event.preventDefault();
      if (submit.isPending || submit.isSuccess) return;
      const missing = review.questions.find((question) => question.required && values[question.revisionId] === undefined);
      setErrorId(missing?.revisionId);
      if (missing) {
        const control = event.currentTarget.elements.namedItem(`review-${missing.revisionId}`);
        if (control instanceof RadioNodeList) (control[0] as HTMLInputElement | undefined)?.focus();
        return;
      }
      submit.mutate();
    }}>
      <fieldset className="space-y-4" disabled={submit.isPending || submit.isSuccess}>
        <ReviewFields questions={review.questions} values={values} errorId={errorId} onChange={(id, value) => {
          setValues((old) => ({ ...old, [id]: value }));
          if (id === errorId) setErrorId(undefined);
        }} />
      </fieldset>
      {errorId && <p id="review-field-error" role="alert" className="text-sm text-destructive">Selecione uma nota para a experiência geral.</p>}
      <Button className="min-h-11 w-full" type="submit" disabled={submit.isPending || submit.isSuccess}>{submit.isPending ? "Enviando…" : submit.isSuccess ? "Avaliação enviada" : submit.isError ? "Tentar novamente" : "Enviar avaliação"}</Button>
    </form>
  </>;
}

function Unavailable() {
  return <p role="status">Este link de avaliação está indisponível. Peça um novo ao espaço.</p>;
}

export default function PublicEventReview() {
  const { token = "" } = useParams();
  const query = useQuery({ queryKey: ["public-event-review", token], queryFn: ({ signal }) => reviews.readPublic(token, signal), retry: false, gcTime: 0, refetchOnWindowFocus: false });
  return <main className="min-h-screen bg-eventhub-background px-4 py-8 sm:py-14">
    <section className="mx-auto max-w-md rounded-xl border bg-card p-5 text-card-foreground shadow-sm sm:p-7">
      {query.isPending && <ContentSkeleton label="Carregando avaliação…" blocks={["h-4 w-28","h-8 w-3/4","h-5 w-2/3","h-16","h-24","h-11"]} />}
      {query.isError && (axios.isAxiosError(query.error) && query.error.response?.status === 404 ? <Unavailable /> : <div className="space-y-3">
        <ErrorFeedback error={query.error} fallback="Não foi possível carregar a avaliação." onRetry={() => void query.refetch()} />
      </div>)}
      {query.data?.status === "received" && <h1 className="text-xl font-semibold">Esta avaliação já foi recebida</h1>}
      {query.data?.status === "ready" && <ResponseForm key={token} token={token} review={query.data} />}
    </section>
  </main>;
}
