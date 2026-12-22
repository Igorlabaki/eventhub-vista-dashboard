import { ErrorFeedback } from "@/components/ui/error-feedback";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ServiceArtworkGallery } from "@/components/service/ServiceArtworkGallery";
import { proposalServiceRevisionService } from "@/services/proposal-service-revision.service";
import { notifySuccess } from "@/lib/user-feedback";
import { formatCurrency } from "@/lib/utils";

export function PublicServiceRevision({ proposalKey, revisionId, proposalPath }: {
  proposalKey: string;
  revisionId: string;
  proposalPath: string;
}) {
  const revision = useQuery({
    queryKey: ["proposal-service-revision", proposalKey, revisionId],
    queryFn: () => proposalServiceRevisionService.read(proposalKey, revisionId),
    retry: false,
  });
  const accept = useMutation({
    mutationFn: () => proposalServiceRevisionService.accept(proposalKey, revisionId),
    onSuccess: () => {
      notifySuccess({ description: "Revisão aprovada." });
      void revision.refetch();
    },
  });
  const data = revision.data;
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-10">
    <a href={proposalPath} className="text-sm underline">Voltar ao orçamento</a>
    <h1 className="text-xl font-semibold">Revisão dos serviços do evento</h1>
    {revision.isPending && (
      <div role="status" aria-busy="true" className="space-y-2">
        <span className="sr-only">Carregando revisão…</span>
        <Skeleton className="h-16 motion-reduce:animate-none" />
        <Skeleton className="h-24 motion-reduce:animate-none" />
      </div>
    )}
    {revision.isError && <ErrorFeedback error={revision.error} fallback="Não foi possível abrir a revisão." onRetry={() => void revision.refetch()} />}
    {data && <>
      <dl className="grid grid-cols-2 gap-3 rounded-lg border p-4">
        <div><dt>Total anterior</dt><dd>{formatCurrency(data.previous.totalAmount)}</dd></div>
        <div><dt>Total revisado</dt><dd className="font-semibold">{formatCurrency(data.next.totalAmount)}</dd></div>
      </dl>
      <div className="space-y-3">
        {data.next.serviceLines.map((line) => {
          const previous = data.previous.serviceLines.find((entry) => entry.serviceId === line.serviceId);
          return <article key={line.serviceId} className="space-y-2 rounded-lg border p-4">
            <h2 className="font-semibold">{line.serviceName}</h2>
            <p className="text-sm">{formatCurrency(previous?.amount ?? 0)} → {formatCurrency(line.amount)}</p>
            {line.pricingType === "PER_PERSON" && <p className="text-sm">
              {line.quantity} atendidos · {line.halfQuantity ?? 0} meias · {line.courtesyQuantity ?? 0} cortesias
            </p>}
            {line.menu?.map((section, index) => <section key={index}>
              <h3 className="font-medium">{section.name}</h3>
              <ul className="list-disc pl-5">{section.items.map((item, position) => <li key={position}>
                {item.name}{item.description && ` · ${item.description}`}
              </li>)}</ul>
            </section>)}
            {!!previous?.menu?.length && <details className="text-sm">
              <summary className="cursor-pointer">Cardápio aprovado anteriormente</summary>
              {previous.menu.map((section, index) => <p key={index}>
                <strong>{section.name}</strong> · {section.items.map((item) => item.name).join(", ")}
              </p>)}
            </details>}
            {line.addOns?.map((item, index) => <p key={index} className="text-sm">
              {item.name} · {item.quantity} × {formatCurrency(item.unitPriceCents / 100)}
            </p>)}
            {!!line.gallery?.length && <ServiceArtworkGallery items={line.gallery} venueId={data.venueId}
              proposalKey={proposalKey} revisionId={revisionId} />}
          </article>;
        })}
      </div>
      <p className="text-sm">A aprovação atualiza o orçamento. Documentos assinados e cobranças já emitidas permanecem como foram registrados.</p>
      {data.acceptedAt || accept.isSuccess ? <p>Serviços aprovados</p> : data.active ? (
        <Button disabled={accept.isPending} onClick={() => accept.mutate()}>Aprovar revisão dos serviços</Button>
      ) : <p>Esta revisão foi substituída ou o orçamento mudou. Solicite um link atualizado ao espaço.</p>}
      {accept.isError && <ErrorFeedback error={accept.error} fallback="Não foi possível aprovar a revisão." />}
    </>}
  </main>;
}
