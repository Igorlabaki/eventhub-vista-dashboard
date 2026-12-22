import { useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ReviewFields } from "@/components/event-review/ReviewFields";
import { formatPeriod, formatReviewInstant, questionLabels, reviewError, reviews, useReviewAccess, type AnswerValue, type Question, type QuestionType, type ReviewResults, type Settings } from "@/components/event-review/api";

const panel = "rounded-xl border bg-card p-4 sm:p-6";
const number = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function SettingsEditor({ venueId, initial, refresh }: { venueId: string; initial: Settings; refresh: () => Promise<Settings | undefined> }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(initial);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [extras, setExtras] = useState(initial.questions.filter((question) => !["experience", "improvements"].includes(question.id ?? "")));
  const [preview, setPreview] = useState(false);
  const [values, setValues] = useState<Record<string, AnswerValue>>({});
  const [updated, setUpdated] = useState(false);
  const [previousDraft, setPreviousDraft] = useState<{ enabled: boolean; extras: Question[] }>();
  const save = useMutation({
    mutationFn: () => reviews.save(venueId, { enabled, revision: saved.revision, questions: extras.map(({ id, title, type }) => ({ id, title, type })) }),
    onSuccess: (result) => {
      setSaved(result); setExtras(result.questions.slice(2)); setUpdated(true);
      void queryClient.invalidateQueries({ queryKey: ["event-review"] });
    },
  });
  const previewQuestions = [...saved.questions.slice(0, 2), ...extras.filter(({ title }) => title.trim())];
  const updateExtra = (index: number, update: Partial<Question>) => setExtras((items) => items.map((item, idx) => idx === index ? { ...item, ...update } : item));
  const move = (index: number, to: number) => setExtras((items) => {
    const copy = [...items];
    [copy[index], copy[to]] = [copy[to], copy[index]];
    return copy;
  });
  return <>
    <form className="space-y-4" onChange={() => setUpdated(false)} onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <div className={`${panel} flex items-start justify-between gap-4`}>
        <div><label htmlFor="review-enabled" className="font-semibold">Ativar avaliação pós-evento</label><p className="text-sm text-muted-foreground">
          {enabled ? "Libera o envio a partir do dia seguinte ao término do evento." : "Novos convites e renovações ficam suspensos. Os links ativos continuam funcionando até vencer."}
        </p></div><Switch id="review-enabled" checked={enabled} onCheckedChange={(value) => { setEnabled(value); setUpdated(false); }} />
      </div>
      <section className={`${panel} space-y-4`}>
        <h2 className="text-lg font-semibold">Questionário padrão</h2>
        <div><h3 className="mb-2 text-sm font-semibold">Perguntas fixas</h3>{saved.questions.slice(0, 2).map((question) => <div key={question.revisionId} className="flex flex-wrap justify-between gap-1 border-t py-2 text-sm">
          <span>{question.title}</span><span className="text-muted-foreground">{questionLabels[question.type]} · {question.required ? "Obrigatória" : "Opcional"}</span>
        </div>)}</div>
        <div className="flex flex-wrap items-baseline justify-between gap-1"><h3 className="text-sm font-semibold">Perguntas personalizadas</h3><span className="text-xs text-muted-foreground">Até 2 perguntas opcionais</span></div>
        {extras.map((question, index) => <div key={question.revisionId} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <Input aria-label={`Pergunta personalizada ${index + 1}`} value={question.title} required maxLength={160} onChange={(event) => updateExtra(index, { title: event.target.value })} />
          <select className="min-h-10 rounded-md border bg-background px-2 text-sm" aria-label={`Tipo da pergunta ${index + 1}`} value={question.type} onChange={(event) => updateExtra(index, { type: event.target.value as QuestionType })}>
            {Object.entries(questionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <div className="flex gap-1">
            <Button type="button" variant="outline" size="icon" disabled={index === 0} aria-label="Mover pergunta para cima" onClick={() => { move(index, index - 1); setUpdated(false); }}><ChevronUp className="size-4" /></Button>
            <Button type="button" variant="outline" size="icon" disabled={index === extras.length - 1} aria-label="Mover pergunta para baixo" onClick={() => { move(index, index + 1); setUpdated(false); }}><ChevronDown className="size-4" /></Button>
            <Button type="button" variant="outline" size="icon" aria-label="Remover pergunta" onClick={() => { setExtras((items) => items.filter((_, idx) => idx !== index)); setUpdated(false); }}><Trash2 className="size-4" /></Button>
          </div>
        </div>)}
        {extras.length < 2 && <Button variant="outline" type="button" onClick={() => { setExtras((items) => [...items, { title: "", type: "binary", required: false, revisionId: globalThis.crypto.randomUUID() }]); setUpdated(false); }}><Plus className="mr-1 size-4" />Adicionar pergunta</Button>}
      </section>
      {save.isError && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{reviewError(save.error, "Não foi possível salvar. Tente novamente.")}</p>
        <Button type="button" variant="outline" onClick={async () => {
          const remote = await refresh();
          if (!remote) return;
          setPreviousDraft({ enabled, extras });
          setSaved(remote); setEnabled(remote.enabled); setExtras(remote.questions.slice(2)); save.reset();
        }}>Recarregar versão salva</Button></div>}
      {previousDraft && <div className="space-y-2 rounded-md border bg-card p-3 text-sm"><p>O rascunho anterior está disponível para revisão.</p><Button type="button" variant="outline" onClick={() => {
        const currentIds = new Set(saved.questions.map(({ id }) => id));
        setEnabled(previousDraft.enabled);
        setExtras(previousDraft.extras.map((item) => item.id && !currentIds.has(item.id) ? { ...item, id: undefined } : item));
        setPreviousDraft(undefined);
      }}>Recuperar rascunho</Button></div>}
      <div className="flex flex-wrap items-center justify-end gap-2"><span role="status" className="mr-auto text-sm">{updated ? "Alterações salvas." : ""}</span>
        <Button variant="outline" type="button" onClick={() => { setValues({}); setPreview(true); }}>Visualizar como cliente</Button>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Salvando…" : "Salvar alterações"}</Button>
      </div>
    </form>
    <Dialog open={preview} onOpenChange={setPreview}><DialogContent className="max-h-[85vh] overflow-y-auto">
      <DialogHeader><DialogTitle>Prévia do formulário</DialogTitle><DialogDescription>Avalie sua experiência</DialogDescription></DialogHeader>
      <ReviewFields questions={previewQuestions} values={values} onChange={(id, value) => setValues((previous) => ({ ...previous, [id]: value }))} />
      <Button variant="outline" onClick={() => setPreview(false)}>Voltar à configuração</Button>
    </DialogContent></Dialog>
  </>;
}

function Results({ venueId, scope, data }: { venueId: string; scope: readonly unknown[]; data: ReviewResults }) {
  const [selectedId, setSelectedId] = useState<string>();
  const selected = data.questions.find((question) => question.questionRevisionId === selectedId);
  const comments = useInfiniteQuery({
    queryKey: ["event-review", "comments", ...scope, selectedId], initialPageParam: undefined as string | undefined,
    queryFn: ({ signal, pageParam }) => reviews.comments(venueId, selectedId!, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(selectedId && selected?.type === "text" && data.canReadComments), retry: false,
  });
  return <section className={panel}>
    <h2 className="text-lg font-semibold">Resultados por pergunta</h2>
    <p className="mb-3 text-sm text-muted-foreground">{data.validSubmissionCount ? `${data.validSubmissionCount} ${data.validSubmissionCount === 1 ? "avaliação recebida" : "avaliações recebidas"}` : "Nenhuma avaliação recebida ainda"}</p>
    <table className="w-full table-fixed text-sm"><thead><tr className="border-b text-muted-foreground"><th className="text-left">Pergunta</th><th className="w-14 text-right sm:w-24">Média</th><th className="w-24 text-right sm:w-36">Clientes que responderam</th></tr></thead>
      <tbody>{data.questions.map((question) => <tr key={question.questionRevisionId} className="border-b align-middle">
        <th scope="row" className="py-2 text-left font-medium"><button type="button" className="w-full break-words rounded p-1 text-left text-primary hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring" aria-expanded={selectedId === question.questionRevisionId} onClick={() => setSelectedId((id) => id === question.questionRevisionId ? undefined : question.questionRevisionId)}>
          {question.label}<span className="block text-xs text-muted-foreground">{questionLabels[question.type]}{!question.current && ` · Pergunta anterior${question.versionDate ? ` (${formatReviewInstant(question.versionDate)})` : ""}`}</span>
        </button></th>
        <td className="text-right tabular-nums">{question.average === null ? <span aria-label={question.type === "rating" ? "Sem notas" : "Média não se aplica"}>—</span> : `${number.format(question.average)}/5`}</td>
        <td className="text-right tabular-nums">{question.responseCount}</td>
      </tr>)}</tbody></table>
    {selected && <section className="mt-4 space-y-3 rounded-md border bg-muted/30 p-3" aria-label={`Detalhes: ${selected.label}`}>
      <div className="flex flex-wrap justify-between gap-1"><h3 className="font-semibold">{selected.label}</h3><p className="text-sm text-muted-foreground">{selected.responseCount} {selected.responseCount === 1 ? "cliente respondeu" : "clientes responderam"}</p></div>
      {selected.type !== "text" && <ul className="space-y-2">{selected.distribution.map(({ value, count }) => <li key={String(value)} className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2 text-sm">
        <span>{typeof value === "boolean" ? (value ? "Sim" : "Não") : `Nota ${value}`}</span>
        <div className="h-2 rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{ width: `${selected.responseCount ? 100 * count / selected.responseCount : 0}%` }} /></div>
        <span className="text-right tabular-nums">{count}</span>
      </li>)}</ul>}
      {selected.type === "text" && (!data.canReadComments ? <p>Você não tem acesso aos comentários.</p> : <>
        {comments.isPending && <p role="status">Carregando respostas…</p>}
        {comments.isError && <div role="alert" className="space-y-2"><p>Não foi possível carregar os comentários.</p><Button variant="outline" onClick={() => void comments.refetch()}>Tentar novamente</Button></div>}
        {comments.data?.pages[0]?.items.length === 0 && <p>Nenhuma resposta em texto ainda.</p>}
        <ul className="divide-y">{comments.data?.pages.flatMap((page) => page.items).map((item) => <li key={item.id} className="py-3 break-words">
          <p className="font-medium">{item.recipientName}</p><p className="text-sm text-muted-foreground"><Link className="text-primary underline underline-offset-2" to={`/proposal/${encodeURIComponent(item.proposalId)}`}>{item.eventLabel}</Link> · {formatPeriod(item.startDay, item.endDay)}</p><p className="mt-2 whitespace-pre-wrap text-sm">{item.value}</p>
        </li>)}</ul>
        {comments.hasNextPage && <Button variant="outline" disabled={comments.isFetchingNextPage} onClick={() => void comments.fetchNextPage()}>Ver mais respostas</Button>}
      </>)}
    </section>}
  </section>;
}

export default function VenueEventReviews() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { userId, permissions, scope } = useReviewAccess(id);
  const manage = permissions.has("EDIT_VENUE_INFO");
  const read = permissions.has("VIEW_VENUE_EVENTS");
  const settingsTab = manage && (params.get("aba") === "configuracao" || !read);
  const settings = useQuery({ queryKey: ["event-review", "settings", ...scope], queryFn: ({ signal }) => reviews.settings(id, signal), enabled: Boolean(userId && settingsTab), retry: false });
  const results = useQuery({ queryKey: ["event-review", "results", ...scope], queryFn: ({ signal }) => reviews.results(id, signal), enabled: Boolean(userId && read && !settingsTab), retry: false });
  return <DashboardLayout title="Avaliação do cliente" subtitle="Avaliações pós-evento do espaço">
    <div className="mx-auto max-w-4xl space-y-4">
      {manage && read && <nav className="flex gap-1 border-b" aria-label="Avaliação no espaço"><Button variant={settingsTab ? "ghost" : "secondary"} aria-pressed={!settingsTab} onClick={() => setParams({ aba: "resultados" })}>Resultados</Button><Button variant={settingsTab ? "secondary" : "ghost"} aria-pressed={settingsTab} onClick={() => setParams({ aba: "configuracao" })}>Configuração</Button></nav>}
      {settingsTab && (settings.data ? <SettingsEditor key={scope.join(":")} venueId={id} initial={settings.data} refresh={async () => (await settings.refetch()).data} /> : settings.isError ? <div role="alert"><p>Não foi possível carregar a configuração.</p><Button onClick={() => void settings.refetch()}>Tentar novamente</Button></div> : <p role="status">Carregando configuração…</p>)}
      {!settingsTab && read && (results.data ? <Results key={scope.join(":")} venueId={id} scope={scope} data={results.data} /> : results.isError ? <div role="alert"><p>Não foi possível carregar os resultados.</p><Button onClick={() => void results.refetch()}>Tentar novamente</Button></div> : <p role="status">Carregando resultados…</p>)}
    </div>
  </DashboardLayout>;
}
