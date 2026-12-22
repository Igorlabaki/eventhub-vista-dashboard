import { ErrorFeedback } from "@/components/ui/error-feedback";
import { notifySuccess } from "@/lib/user-feedback";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { ProposalOptionBallot } from "@/components/proposal/ProposalOptionBallot";
import { handleBackendError } from "@/lib/error-handler";
import { optionPollService, type GuestOptionPoll } from "@/services/proposal-option-polls.service";

function voterFor(pollId: string) {
  const key = `eventhub:poll:${pollId}`;
  const voter = crypto.randomUUID();
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    localStorage.setItem(key, voter);
  } catch {
    // Treat unavailable storage as a single page session.
  }
  return voter;
}

function Poll({ id }: { id: string }) {
  const [voter] = useState(() => voterFor(id));
  const client = useQueryClient();
  const queryKey = ["guest-option-poll", id, voter];
  const query = useQuery({ queryKey, queryFn: () => optionPollService.read(id, voter), retry: false });
  const poll = query.data;
  const vote = useMutation({
    mutationFn: (optionId: string) => optionPollService.vote(id, voter, optionId),
    onMutate: () => client.cancelQueries({ queryKey, exact: true }),
    onSuccess: ({ selectedOptionId }) => {
      notifySuccess({ description: "Voto registrado." });
      client.setQueryData<GuestOptionPoll>(queryKey, (current) => current && { ...current, selectedOptionId });
    },
    onError: () => { void query.refetch(); },
  });

  if (!poll) return <main className="p-6">
    {query.isPending ? (
      <div role="status" aria-busy="true" className="mx-auto max-w-xl space-y-3">
        <span className="sr-only">Carregando enquete…</span>
        {[0, 1, 2].map((item) => <Skeleton key={item} className="h-24 rounded-xl motion-reduce:animate-none" />)}
      </div>
    ) : <ErrorFeedback error={query.error} fallback="Não foi possível abrir a enquete." onRetry={() => void query.refetch()} />}
  </main>;
  return <main className="min-h-screen" style={{ backgroundColor: poll.venue.proposalPrimaryColor || "#111315" }}>
    <ProposalOptionBallot poll={poll} venue={poll.venue} confirmedOptionName={poll.confirmedOptionName} voting={{
      activeVote: poll.selectedOptionId,
      pendingOptionId: vote.isPending ? vote.variables : undefined,
      error: vote.isError ? handleBackendError(vote.error, "Não foi possível registrar seu voto.").message : "",
      onVote: (optionId) => {
        if (!poll.closed && !vote.isPending && optionId !== poll.selectedOptionId) vote.mutate(optionId);
      },
    }} />
  </main>;
}

export default function ProposalOptionPoll() {
  const { id } = useParams();
  return id ? <Poll key={id} id={id} /> : null;
}
