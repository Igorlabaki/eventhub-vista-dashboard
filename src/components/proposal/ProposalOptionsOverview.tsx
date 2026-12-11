import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { optionMoney, optionPeriod } from "@/lib/published-proposal-option";
import { proposalOptionsService, type ProposalOptionDraft } from "@/services/proposal-options.service";
import { ProposalDateConflict, type ProposalDateDetails } from "./ProposalDateConflict";

function draftPeriod({ date, startDay, endDay, startHour, endHour }: ProposalOptionDraft) {
  const day = date?.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
  const startDate = new Date(`${day ?? startDay}T${startHour}:00Z`);
  const endDate = new Date(`${day ?? endDay}T${endHour}:00Z`);
  if (day && endDate < startDate) endDate.setUTCDate(endDate.getUTCDate() + 1);
  return { startDate, endDate };
}

export function ProposalOptionsOverview({ proposal, published, canEdit, showAmounts, description }: {
  proposal: ProposalDateDetails;
  published: boolean;
  canEdit: boolean;
  showAmounts: boolean;
  description?: string;
}) {
  const proposalId = proposal.id;
  const publication = useQuery({
    queryKey: ["published-proposal-options", proposalId],
    queryFn: () => proposalOptionsService.published(proposalId),
    enabled: published,
    retry: false,
  });
  const selectedId = publication.data?.selectedOptionId;
  const draft = useQuery({
    queryKey: ["proposal-option-overview-draft", proposalId],
    queryFn: () => proposalOptionsService.editor(proposalId),
    enabled: !published && canEdit,
    retry: false,
  });

  return (
    <section className="w-full min-w-0 space-y-5 rounded-xl bg-white p-6 shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-primary">Opções do orçamento</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {published ? selectedId ? "Escolha registrada pelo cliente" : "Opções publicadas" : "Rascunho · opções ainda não publicadas"}
          </p>
        </div>
        {canEdit && (
          <Button asChild variant="outline">
            <Link to={`/proposal/${proposalId}/edit?opcoes=1`}>
              {published ? "Gerenciar opções" : "Continuar edição"}
            </Link>
          </Button>
        )}
      </div>

      {!published && canEdit && (draft.isPending ? (
        <div role="status" aria-busy="true" className="space-y-2">
          <span className="sr-only">Carregando rascunho…</span>
          <Skeleton className="h-20 rounded-lg motion-reduce:animate-none" />
          <Skeleton className="h-20 rounded-lg motion-reduce:animate-none" />
        </div>
      )
        : draft.isError ? <Button type="button" variant="outline" onClick={() => void draft.refetch()}>Recarregar rascunho</Button>
        : <ul className="space-y-2">
          {draft.data?.options.map((option, index) => <li key={option.id} className="rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="min-w-0 break-words font-semibold">{option.name || `Opção ${index + 1}`}</h3>
              <ProposalDateConflict proposal={{ ...proposal, ...draftPeriod(option) }} />
            </div>
            <p className="text-sm text-muted-foreground">{option.guestNumber > 0 ? `${option.guestNumber} convidados` : "Convidados a definir"}</p>
          </li>)}
        </ul>)}

      {published && (publication.isPending ? (
        <div role="status" aria-busy="true" className="space-y-2">
          <span className="sr-only">Carregando opções…</span>
          <Skeleton className="h-20 rounded-lg motion-reduce:animate-none" />
          <Skeleton className="h-20 rounded-lg motion-reduce:animate-none" />
        </div>
      )
        : publication.isError || !publication.data?.options.length ? (
          <div role="alert" className="space-y-2">
            <p>Não foi possível carregar as opções publicadas.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void publication.refetch()}>Tentar novamente</Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {publication.data.options.map((option) => (
              <li key={option.id} className={`space-y-2 rounded-lg border p-4 ${selectedId === option.id ? "border-primary bg-primary/5" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="min-w-0 break-words font-semibold">{option.name}</h3>
                    <ProposalDateConflict proposal={{ ...proposal, startDate: option.startDate, endDate: option.endDate }} />
                  </div>
                  {showAmounts && <strong className="tabular-nums">{optionMoney(option.totalAmount)}</strong>}
                </div>
                {selectedId === option.id && <p className="text-sm font-medium text-primary">Escolhida pelo cliente</p>}
                <p className="text-sm text-muted-foreground">{optionPeriod(option)} · {option.guestNumber} convidados</p>
                {(showAmounts || option.services.length > 0) && (
                  <details className="text-sm">
                    <summary className="cursor-pointer font-medium">Ver composição</summary>
                    <ul className="mt-2 space-y-1">
                      {showAmounts && <li className="flex justify-between gap-2"><span>Locação</span><span>{optionMoney(option.basePrice)}</span></li>}
                      {option.extraHoursQty > 0 && <li className="flex justify-between gap-2">
                        <span>{option.extraHoursQty} h extra(s)</span>
                        {showAmounts && <span>{optionMoney(option.extraHoursQty * option.extraHourPrice)}</span>}
                      </li>}
                      {option.services.map((service, index) => (
                        <li key={service.serviceId ?? index} className="flex justify-between gap-2">
                          <span className="min-w-0 break-words">{service.name}{service.courtesyQuantity > 0 && ` · ${service.courtesyQuantity} de cortesia`}</span>
                          {showAmounts && <span className="shrink-0">{optionMoney(service.amount)}</span>}
                        </li>
                      ))}
                      {showAmounts && option.discountAmount > 0 &&
                        <li className="flex justify-between gap-2"><span>Desconto</span><span>−{optionMoney(option.discountAmount)}</span></li>}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        ))}
      {description?.trim() && <div className="space-y-1 border-t pt-4 text-sm">
        <h3 className="font-medium">Descrição do evento</h3>
        <p className="whitespace-pre-wrap break-words text-muted-foreground">{description}</p>
      </div>}
    </section>
  );
}
