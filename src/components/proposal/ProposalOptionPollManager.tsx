import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { notifySuccess } from "@/lib/user-feedback";
import { useCallback, useId, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ProposalOptionBallot } from "@/components/proposal/ProposalOptionBallot";
import { publicActionClass, publicCardClass, publicLeadClass, publicTitleClass } from "@/components/proposal/public-list-pattern";
import { handleBackendError } from "@/lib/error-handler";
import { optionPollService, type GuestOptionPoll, type OptionPoll } from "@/services/proposal-option-polls.service";
import type { PublishedOptions } from "@/services/proposal-options.service";

export function ProposalOptionPollManager({ reference, publication, venue }: {
  reference: string;
  publication: PublishedOptions;
  venue: GuestOptionPoll["venue"];
}) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Pick<OptionPoll, "question" | "showPrices" | "options" | "deadline" | "closed">>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cardTitle = useId();
  const previewButton = useRef<HTMLButtonElement>(null);
  const focusBackButton = useCallback((button: HTMLButtonElement | null) => button?.focus(), []);
  const client = useQueryClient();
  const pollKey = ["managed-option-poll", reference, publication.revision];
  const status = useQuery({
    queryKey: pollKey,
    queryFn: () => optionPollService.manage(reference, publication.revision, { action: "status" }),
    retry: false,
  });
  const poll = status.data;
  const pollUrl = poll ? new URL(`/enquete/${poll.id}`, window.location.origin).href : "";
  const total = Object.values(poll?.counts ?? {}).reduce((sum, count) => sum + count, 0);
  const max = Math.max(0, ...Object.values(poll?.counts ?? {}));
  const tied = max > 0 && Object.values(poll?.counts ?? {}).filter((count) => count === max).length > 1;
  const cardStyle = {
    backgroundColor: venue.proposalSecondaryColor || "#ffffff",
    color: venue.proposalTextColor || "#181818",
  };
  const actionClass = `${publicActionClass} h-auto hover:text-black`;
  const fieldClass = "mt-1 w-full rounded-lg border border-current/25 bg-transparent text-inherit [color-scheme:inherit]";

  async function manage(action: Parameters<typeof optionPollService.manage>[2]) {
    setBusy(true);
    setError("");
    try {
      await client.cancelQueries({ queryKey: pollKey, exact: true });
      const result = await optionPollService.manage(reference, publication.revision, action);
      client.setQueryData(pollKey, result);
      if (action.action === "close") {
        notifySuccess({ title: "Votação encerrada!", description: "Os resultados continuam disponíveis para consulta." });
      }
      if (action.action === "reopen") {
        notifySuccess({ title: "Enquete reaberta!", description: "O link e os votos anteriores continuam válidos." });
      }
    } catch (error) {
      setError(handleBackendError(error, "Não foi possível atualizar a enquete.").message);
    } finally {
      setBusy(false);
    }
  }

  async function refreshResults() {
    setError("");
    const result = await status.refetch();
    if (result.isSuccess) {
      notifySuccess({ title: "Resultado atualizado!", description: "A contagem mostra os votos mais recentes." });
    }
  }

  function readDraft(form: HTMLFormElement) {
    setError("");
    const values = new FormData(form);
    const optionIds = values.getAll("option").map(String);
    if (optionIds.length < 2) { setError("Selecione pelo menos duas opções."); return; }
    const question = String(values.get("question") ?? "").trim();
    if (!question) { setError("Informe a pergunta da enquete."); return; }
    const deadlineValue = String(values.get("deadline") ?? "");
    const deadline = deadlineValue ? new Date(deadlineValue) : null;
    if (deadline && (!Number.isFinite(deadline.getTime()) || deadline.getTime() <= Date.now())) {
      setError("Informe um prazo futuro.");
      return;
    }
    return { optionIds, question, showPrices: values.get("price") === "show", deadline: deadline?.toISOString() };
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = readDraft(event.currentTarget);
    if (draft) void manage({ action: "create", ...draft });
  }

  function showPreview(form: HTMLFormElement | null) {
    if (!form?.reportValidity()) return;
    const draft = readDraft(form);
    if (!draft) return;
    setPreview({
      question: draft.question, showPrices: draft.showPrices, deadline: draft.deadline ?? null, closed: false,
      options: publication.options.filter((option) => draft.optionIds.includes(option.id)),
    });
  }

  return <>
    <Dialog open={open} onOpenChange={(value) => {
      if (busy) return;
      setOpen(value);
      setPreview(undefined);
      setError("");
      if (value && status.isError) void status.refetch();
    }}>
      <section aria-labelledby={cardTitle}
        className={`${publicCardClass} flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between`}
        style={cardStyle}>
        <div className="min-w-0">
          <h2 id={cardTitle} className={publicTitleClass}>Enquete do evento</h2>
          <p className={publicLeadClass}>Envie uma votação ao grupo para ajudar a escolher a opção do evento.</p>
        </div>
        <DialogTrigger className={`${publicActionClass} shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4`}
          style={{ outlineColor: venue.proposalTextColor || "#181818" }}>
          {status.isPending ? "Enquete" : poll || publication.selectedOptionId ? "Ver enquete" : "Criar enquete"}
        </DialogTrigger>
      </section>
      <DialogContent
        className={`max-h-[88vh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-xl border-current/15 font-['Manrope',sans-serif] [&>button[data-state=open]]:bg-transparent [&>button[data-state=open]]:text-inherit ${preview ? "max-w-3xl" : "max-w-xl"}`}
        style={cardStyle}>
        <DialogTitle className={`${publicTitleClass} pr-8`}>{preview ? "Prévia da votação" : "Enquete das opções"}</DialogTitle>
        <DialogDescription className={`${publicLeadClass} text-inherit`}>{preview ? "Confira como a votação aparecerá para os convidados." : "Consulte os convidados antes de fazer sua escolha."}</DialogDescription>
        {preview && <div className="space-y-4">
          <Button type="button" variant="ghost" className={actionClass} ref={focusBackButton} onClick={() => {
            setPreview(undefined);
            requestAnimationFrame(() => previewButton.current?.focus());
          }}>Voltar à configuração</Button>
          <div className="overflow-hidden rounded-xl">
            <ProposalOptionBallot poll={preview} venue={venue} />
          </div>
        </div>}
        <div hidden={!!preview} className="space-y-4">
          {poll && <section className="space-y-3">
            <h2 className={publicTitleClass}>{poll.question}</h2>
            <p className={publicLeadClass}>{poll.closed ? "Enquete encerrada" : "Enquete aberta"} · {total ? `${total} voto(s)` : "Sem votos"}{tied ? " · Empate" : ""}</p>
            {poll.deadline && <p>Prazo até {new Date(poll.deadline).toLocaleString("pt-BR")}</p>}
            <ul className="divide-y divide-current/15 border-y border-current/15">
              {poll.options.map((option) => <li key={option.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0 break-words">{option.name}</span>
                <span className="shrink-0 text-sm tabular-nums">{poll.counts[option.id] ?? 0} voto(s)</span>
              </li>)}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" className={actionClass} onClick={async () => {
                setError("");
                try {
                  await navigator.clipboard.writeText(pollUrl);
                  notifySuccess({ title: "Link copiado!", description: "Compartilhe o link com seus convidados." });
                } catch {
                  setError("Não foi possível copiar o link. Tente novamente.");
                }
              }}>Copiar link</Button>
              {poll.closed ? poll.canReopen && !publication.selectedOptionId && (
                <Button type="button" variant="ghost" className={actionClass} disabled={busy || status.isFetching}
                  onClick={() => void manage({ action: "reopen", pollId: poll.id })}>Reabrir enquete</Button>
              ) : (
                <>
                  <Button type="button" variant="ghost" className={actionClass} disabled={busy || status.isFetching} onClick={() => void refreshResults()}>Atualizar resultado</Button>
                  <Button type="button" variant="ghost" className={actionClass} disabled={busy} onClick={() => void manage({ action: "close", pollId: poll.id })}>Encerrar votação</Button>
                </>
              )}
            </div>
          </section>}
          {poll === null && publication.selectedOptionId && <p>Este orçamento foi confirmado sem uma enquete.</p>}
          {(poll === null || poll?.closed) && !publication.selectedOptionId && <form className="space-y-4" onSubmit={create}>
            <label className="block">Pergunta<Input className={fieldClass} required name="question" maxLength={160} defaultValue="Qual opção você prefere para a festa?" /></label>
            <fieldset className="space-y-1">
              <legend>Alternativas para votação</legend>
              {publication.options.map((option) => <label key={option.id} className="flex gap-2">
                <input name="option" type="checkbox" value={option.id} defaultChecked />{option.name}
              </label>)}
            </fieldset>
            <label className="block">Preços na votação<select name="price" className={`${fieldClass} block p-2`} style={cardStyle}>
              <option value="hide">Sem preços</option><option value="show">Com preços</option>
            </select></label>
            <label className="block">Prazo (opcional)<Input className={fieldClass} name="deadline" type="datetime-local" /></label>
            <div className="flex flex-wrap gap-2">
              <Button ref={previewButton} type="button" variant="ghost" className={actionClass} disabled={busy}
                onClick={(event) => showPreview(event.currentTarget.form)}>Prévia da votação</Button>
              <Button type="submit" variant="ghost" className={actionClass} disabled={busy}>{poll ? "Criar nova enquete" : "Criar enquete"}</Button>
            </div>
          </form>}
          {!status.data && status.isFetching && <ContentSkeleton label="Consultando enquete…" blocks={["h-6 w-2/3","h-10","h-10"]} />}
          {status.isError && <div className="space-y-2">
            <ErrorFeedback error={status.error} fallback="Não foi possível consultar a enquete." />
            <Button type="button" variant="ghost" className={actionClass} disabled={status.isFetching} onClick={() => void status.refetch()}>Tentar novamente</Button>
          </div>}
          {error && <ErrorFeedback fallback={error} />}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
