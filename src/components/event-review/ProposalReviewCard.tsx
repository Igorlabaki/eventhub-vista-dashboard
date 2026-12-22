import { notifyError, notifySuccess } from "@/lib/user-feedback";
import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useState } from "react";
import { isAxiosError } from "axios";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { whatsAppUrl } from "@/lib/whatsapp-link";
import { formatDay, formatPeriod, formatReviewInstant, reviewError, reviews, useProposalReview, useReviewAccess, type ReviewSummary } from "./api";

type Summary = Extract<ReviewSummary, { visible: true }>;
const labels = {
  UNAVAILABLE: "Indisponível", AVAILABLE: "Disponível para envio", PREPARED: "Link preparado", EXPIRED: "Link vencido",
  INVALID_LINK: "Link invalidado", ANSWERED: "Respondida", INVALID_RESPONSE: "Resposta invalidada",
};

function SendForm({ id, summary }: { id: string; summary: Summary }) {
  const queryClient = useQueryClient();
  const recipient = summary.recipient;
  const verifiedPhone = recipient?.phone ? parsePhoneNumberFromString(recipient.phone) : undefined;
  const phoneValid = Boolean(verifiedPhone?.isValid());
  const period = formatPeriod(summary.event.startDay, summary.event.endDay);
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState(`Oi, ${recipient?.name.trim().split(/\s+/)[0] ?? "tudo bem"}! Pode contar como foi sua experiência com o ${summary.event.spaceName} no evento de ${period}? Sua opinião ajuda a gente a melhorar.`);
  const [preparedUrl, setPreparedUrl] = useState<string>();
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [copied, setCopied] = useState(false);
  const requiresConfirmation = summary.requiresOccurrenceConfirmation && !preparedUrl;
  const whatsapp = recipient?.phone && preparedUrl && message.trim() ? whatsAppUrl(recipient.phone, `${message.trim()}\n\n${preparedUrl}`) : null;
  const prepare = useMutation({
    mutationFn: async () => {
      if (!recipient?.revision || !summary.periodRevision) throw new Error("Missing review context");
      return reviews.prepare(id, { recipientRevision: recipient.revision, periodRevision: summary.periodRevision, confirmedOccurrence: confirmed });
    },
    onSuccess: () => notifySuccess({ description: "Link da avaliação preparado." }),
    onError: (error) => notifyError(undefined, { fallback: reviewError(error, "Não foi possível preparar o link. Tente novamente.") }),
    onSettled: () => { void queryClient.invalidateQueries({ queryKey: ["event-review"] }); },
  });
  async function openWhatsApp() {
    if (!phoneValid || !message.trim()) return;
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    try {
      const result = await prepare.mutateAsync();
      const target = whatsAppUrl(result.recipient.phone, `${message.trim()}\n\n${result.url}`);
      setPreparedUrl(result.url);
      if (popup && !popup.closed) popup.location.replace(target);
      else setPopupBlocked(true);
    } catch {
      popup?.close();
    }
  }
  return <div className="space-y-4">
    <div className="rounded-md border p-3 text-sm"><p className="font-medium">{recipient?.name}</p><p className="text-muted-foreground">{phoneValid ? recipient?.phone : "Revise o WhatsApp do cliente"}</p></div>
    {!phoneValid && summary.canEditContact && <Button variant="outline" asChild><Link to={`/proposal/${id}/edit`}>Editar contato</Link></Button>}
    {requiresConfirmation && <label className="flex min-h-10 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />Confirmo que este evento aconteceu.</label>}
    <label className="grid gap-2 text-sm font-medium">Mensagem para o cliente<Textarea rows={4} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
    <p className="text-sm text-muted-foreground">O link será incluído no fim da mensagem e vale por 30 dias após ser preparado.</p>
    {preparedUrl && <p className="text-sm">{popupBlocked ? "Use o botão para abrir o WhatsApp ou copie o link." : "Conclua o envio no WhatsApp."}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      {preparedUrl && <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(preparedUrl); setCopied(true); } catch { setCopied(false); setPopupBlocked(true); } }}>{copied ? "Link copiado" : "Copiar link"}</Button>}
      {preparedUrl && popupBlocked && <input className="w-full rounded border bg-background p-2 text-sm" aria-label="Link da avaliação" value={preparedUrl} readOnly onFocus={(event) => event.target.select()} />}
      {popupBlocked && whatsapp ? <Button asChild><a href={whatsapp} target="_blank" rel="noreferrer">Abrir no WhatsApp</a></Button>
        : <Button disabled={prepare.isPending || !phoneValid || !message.trim() || (requiresConfirmation && !confirmed)} onClick={() => void openWhatsApp()}>{prepare.isPending ? "Preparando…" : "Abrir no WhatsApp"}</Button>}
    </div>
  </div>;
}

function ResponseDetails({ id, venueId, submissionId, canInvalidate }: { id: string; venueId: string; submissionId: string; canInvalidate: boolean }) {
  const { scope } = useReviewAccess(venueId);
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const detail = useQuery({ queryKey: ["event-review", "detail", ...scope, id, submissionId], queryFn: ({ signal }) => reviews.detail(id, submissionId, signal), retry: false });
  const invalidate = useMutation({ mutationFn: () => reviews.invalidate(id, submissionId, reason.trim()), onSuccess: async () => {
    setConfirm(false);
    notifySuccess({ description: "Resposta invalidada." });
    await queryClient.invalidateQueries({ queryKey: ["event-review"] });
  }, onError: (error) => notifyError(undefined, { fallback: reviewError(error, "Não foi possível invalidar a resposta.") }) });
  if (detail.isPending) return <ContentSkeleton label="Carregando respostas…" blocks={["h-5 w-3/4","h-12","h-16"]} />;
  if (!detail.data) return <ErrorFeedback error={detail.error} fallback="Não foi possível carregar a resposta." onRetry={() => void detail.refetch()} />;
  const { event, answers, invalidatedAt, invalidationReason } = detail.data;
  return <div className="space-y-3 break-words">
    <p className="text-sm text-muted-foreground">{event.clientName} · {event.label} · {formatPeriod(event.startDay, event.endDay)}</p>
    {invalidatedAt && <p className="rounded-md border p-2 text-sm">Resposta invalidada em {formatReviewInstant(invalidatedAt)}. {invalidationReason}</p>}
    <dl className="divide-y">{answers.map(({ revisionId, title, type, value }) => <div key={revisionId} className="py-2">
      <dt className="font-medium">{title}</dt><dd className="whitespace-pre-wrap text-sm text-muted-foreground">
        {value === null ? "Sem resposta" : type === "rating" ? `${value}/5` : typeof value === "boolean" ? (value ? "Sim" : "Não") : value}
      </dd>
    </div>)}</dl>
    {canInvalidate && !invalidatedAt && (confirm ? <form className="space-y-2 rounded border p-3" onSubmit={(event) => { event.preventDefault(); invalidate.mutate(); }}>
      <p className="text-sm">A resposta sairá dos resultados e ficará no histórico.</p><label className="grid gap-2 text-sm">Motivo da invalidação<Textarea required maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setConfirm(false)}>Cancelar</Button><Button type="submit" variant="destructive" disabled={!reason.trim() || invalidate.isPending}>Confirmar invalidação</Button></div>
    </form> : <Button variant="outline" onClick={() => setConfirm(true)}>Invalidar resposta</Button>)}
  </div>;
}

export function ProposalReviewCard({ id, venueId }: { id: string; venueId: string }) {
  const query = useProposalReview(id, venueId);
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [detail, setDetail] = useState<string>();
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const summary = query.data?.visible ? query.data : undefined;
  const sendOpen = Boolean(summary?.canSend && params.get("avaliacao") === "enviar");
  const revoke = useMutation({ mutationFn: () => reviews.revoke(id, summary!.invite!.id), onSuccess: () => {
    setConfirmRevoke(false);
    notifySuccess({ description: "Link da avaliação revogado." });
    void queryClient.invalidateQueries({ queryKey: ["event-review"] });
  }, onError: (error) => notifyError(undefined, { fallback: reviewError(error, "Não foi possível revogar o link.") }) });
  function setSendOpen(open: boolean) {
    setParams((old) => { const next = new URLSearchParams(old); if (open) next.set("avaliacao", "enviar"); else next.delete("avaliacao"); return next; }, { replace: true });
  }
  if (!summary) {
    const unavailable = isAxiosError(query.error) && [401, 403, 404].includes(query.error.response?.status ?? 0);
    return query.isError && !unavailable ? <ErrorFeedback error={query.error} fallback="Não foi possível consultar a avaliação." onRetry={() => void query.refetch()} /> : null;
  }
  const latest = summary.history?.[0];
  const sendLabel = summary.status === "PREPARED" ? "Reabrir no WhatsApp" : summary.status === "EXPIRED" ? "Gerar novo link" : summary.status === "INVALID_RESPONSE" ? "Enviar nova avaliação" : "Enviar avaliação";
  const availableOn = summary.status === "UNAVAILABLE" && summary.eligibilityReason === "FUTURE" && summary.availableOn;
  return <section className="min-w-0 flex-[1_1_20rem] space-y-2 rounded-xl border bg-card px-3 py-2" aria-labelledby="proposal-review-heading">
    <div className="flex min-h-[26px] flex-wrap items-center gap-x-2 gap-y-1">
      <h2 id="proposal-review-heading" className="text-sm font-semibold">Avaliação do cliente</h2>
      {availableOn
        ? <p className="text-sm text-muted-foreground">Disponível em {formatDay(availableOn)}</p>
        : <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">{labels[summary.status]}</span>}
    </div>
    {summary.status === "UNAVAILABLE" && !availableOn && <p className="text-sm text-muted-foreground">
      {summary.eligibilityReason === "NO_DATES" ? "Cadastre uma data de fechamento em Agendar Data." : "A avaliação fica disponível após a aprovação e a realização do evento."}
      {summary.eligibilityReason === "NO_DATES" && summary.canEditDates && <> <Link className="text-primary underline" to={`/proposal/${id}/dates`}>Agendar Data</Link></>}
    </p>}
    {summary.status === "PREPARED" && summary.invite && <p className="text-sm text-muted-foreground">Preparado em {formatReviewInstant(summary.invite.preparedAt)}{summary.invite.preparedBy && ` por ${summary.invite.preparedBy}`} · Válido até {formatReviewInstant(summary.invite.expiresAt)}.</p>}
    {summary.submission && <p className="text-sm text-muted-foreground">{summary.submission.rating !== null && `${summary.submission.rating}/5 na experiência geral · `}Respondida em {formatReviewInstant(summary.submission.receivedAt)}.</p>}
    {(summary.canSend || latest || summary.canRevoke) && <div className="flex flex-wrap gap-2">
      {summary.canSend && <Button variant="outline" onClick={() => setSendOpen(true)}>{sendLabel}</Button>}
      {latest && <Button variant="outline" onClick={() => setDetail(latest.id)}>{latest.invalidatedAt ? "Ver resposta invalidada" : "Ver respostas"}</Button>}
      {summary.canRevoke && <Button variant="outline" onClick={() => setConfirmRevoke(true)}>Revogar link</Button>}
    </div>}
    {(summary.history?.length ?? 0) > 1 && <details><summary className="text-sm">Histórico de avaliações</summary><ul className="mt-2 space-y-1">{summary.history?.map((item) => <li key={item.id}><Button size="sm" variant="link" onClick={() => setDetail(item.id)}>{formatReviewInstant(item.submittedAt)}{item.invalidatedAt ? " · Invalidada" : " · Respondida"}</Button></li>)}</ul></details>}
    <Dialog open={sendOpen} onOpenChange={setSendOpen}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader>
      <DialogTitle>{sendLabel}</DialogTitle><DialogDescription>{summary.event.label} · {formatPeriod(summary.event.startDay, summary.event.endDay)}</DialogDescription>
    </DialogHeader>{sendOpen && <SendForm key={`${id}:${summary.recipient?.revision}:${summary.periodRevision}`} id={id} summary={summary} />}</DialogContent></Dialog>
    <Dialog open={Boolean(detail)} onOpenChange={(open) => { if (!open) setDetail(undefined); }}><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Respostas da avaliação</DialogTitle><DialogDescription>Questionário recebido pelo cliente.</DialogDescription></DialogHeader>
      {detail && <ResponseDetails key={detail} id={id} venueId={venueId} submissionId={detail} canInvalidate={summary.canInvalidate} />}
    </DialogContent></Dialog>
    <Dialog open={confirmRevoke} onOpenChange={setConfirmRevoke}><DialogContent><DialogHeader><DialogTitle>Revogar link</DialogTitle><DialogDescription>O cliente precisará receber um novo link para responder.</DialogDescription></DialogHeader>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirmRevoke(false)}>Cancelar</Button><Button variant="destructive" disabled={revoke.isPending} onClick={() => revoke.mutate()}>Revogar link</Button></div>
    </DialogContent></Dialog>
  </section>;
}
