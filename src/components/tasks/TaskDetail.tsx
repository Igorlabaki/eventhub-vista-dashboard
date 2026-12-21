import { notifyError } from "@/lib/user-feedback";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/axios";
import {
  Board,
  Task,
  Detail,
  control,
  costs,
  day,
  link,
  member,
  money,
  priority,
  statuses,
  sum,
} from "./model";
import { url, useScope } from "./queries";
import type { Save } from "./TaskForms";
export type Mode =
  | "new"
  | "edit"
  | "detail"
  | "complete"
  | "expenses"
  | "review";
export function TaskDetail({
  b,
  t,
  save,
  busy,
  show,
  onArchive,
}: {
  b: Board;
  t: Task;
  save: Save;
  busy: boolean;
  show: (m: Mode) => void;
  onArchive?: (id: string, restricted: boolean) => void;
}) {
  const a = b.access,
    scope = useScope(a.venueId),
    base = url(a.venueId) + "/" + t.id;
  const detail = useQuery({
    queryKey: [...scope.key, t.id, t.version],
    queryFn: async () => (await api.get<Detail>(base)).data,
  });
  const [error, setError] = useState("");
  const edit = a.edit && !t.archived,
    done = t.status === "DONE",
    total = sum(t),
    known = t.hasExpenses || t.cost === "NONE";
  const event = b.events.find((e) => e.id === t.eventId);
  async function download(id: string, name: string) {
    try {
      const blob = (
        await api.get(base + "/files/" + id, { responseType: "blob" })
      ).data;
      const el = document.createElement("a");
      el.href = URL.createObjectURL(blob);
      el.download = name;
      el.click();
      setTimeout(() => URL.revokeObjectURL(el.href), 30000);
    } catch (error) {
      notifyError(error, { fallback: "Não foi possível baixar o arquivo." });
    }
  }
  return (
    <div className="space-y-5 text-sm">
      <div className="space-y-1">
        <p>
          {t.archived ? "Arquivada · " : ""}
          {statuses[t.status]} · Prioridade {priority[t.priority]} ·{" "}
          {t.category ?? "Sem categoria"}
        </p>
        <p>
          {member(b, t.assigneeId)} ·{" "}
          {t.due ? "Prazo " + day(t.due) : "Sem prazo"}
        </p>
        {event && (
          <p>
            {event.title} · {day(event.startDate)}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words">{t.description}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {edit && (
          <>
            <Button
              disabled={busy}
              onClick={() =>
                done ? save({ action: "reopen" }) : show("complete")
              }
            >
              {done ? "Reabrir" : "Concluir tarefa"}
            </Button>
            {!done && (
              <Button
                disabled={busy}
                variant="outline"
                onClick={() =>
                  save({ action: t.status === "PENDING" ? "start" : "pause" })
                }
              >
                {t.status === "PENDING" ? "Iniciar" : "Voltar a pendente"}
              </Button>
            )}
            <Button variant="outline" onClick={() => show("edit")}>
              Editar
            </Button>
          </>
        )}
        {a.edit && (
          <Button
            disabled={busy}
            variant="ghost"
            onClick={() => save({ action: t.archived ? "restore" : "archive" })}
          >
            {t.archived ? "Restaurar" : "Arquivar"}
          </Button>
        )}
      </div>
      <section className="space-y-3 rounded-lg border p-4">
        <h3 className="font-semibold">Gastos · {costs[t.cost]}</h3>
        {a.money && (
          <>
            <div className="flex flex-wrap gap-4">
              <span>
                Estimativa <b>{t.estimate == null ? "—" : money(t.estimate)}</b>
              </span>
              <span>
                {t.cost === "REVIEW" ? "Parcial" : "Total"}{" "}
                <b>{known ? money(total) : "Não informado"}</b>
              </span>
              {known && t.estimate != null && (
                <span>
                  Diferença{" "}
                  <b>
                    {total > t.estimate ? "+" : ""}
                    {money(total - t.estimate)}
                  </b>
                </span>
              )}
            </div>
            {t.expenses?.map((e) => (
              <div key={e.id} className="border-t pt-2">
                <p>
                  {e.name} · {day(e.paymentDate)} ·{" "}
                  {money(Math.round(e.amount * 100))}
                </p>
                <Link
                  className={link}
                  to={"/venue/" + a.venueId + "/expenses?expense=" + e.id}
                >
                  Ver em Despesas
                </Link>
                {edit && a.spend && (
                  <button
                    disabled={busy}
                    className="ml-4 text-red-700"
                    onClick={() => {
                      if (
                        confirm(
                          "Desvincular da tarefa? O registro continuará em Despesas.",
                        )
                      )
                        save({ action: "unlink", expenseId: e.id });
                    }}
                  >
                    Desvincular
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {edit && a.spend && (
          <Button variant="outline" onClick={() => show("expenses")}>
            Adicionar despesa
          </Button>
        )}
        {edit && done && t.cost === "REVIEW" && (
          <Button className="ml-1" onClick={() => show("review")}>
            Revisar gasto
          </Button>
        )}
      </section>
      {detail.isError && (
        <button onClick={() => detail.refetch()}>
          Falha ao carregar histórico e arquivos. Tentar novamente
        </button>
      )}
      {detail.isLoading && (
        <div role="status" aria-busy="true" className="space-y-2">
          <span className="sr-only">Carregando histórico e arquivos…</span>
          {[0, 1, 2].map((item) => <Skeleton key={item} className="h-8 motion-reduce:animate-none" />)}
        </div>
      )}
      <section className="space-y-2">
        <h3 className="font-semibold">Anexos privados</h3>
        {detail.data?.files.map((f) => (
          <div key={f.id} className="flex justify-between gap-2">
            <button
              className={link + " break-all"}
              onClick={() => download(f.id, f.name)}
            >
              {f.name}
              {f.receiptExpenseId
                ? " · Comprovante · " +
                  (t.expenses?.find((e) => e.id === f.receiptExpenseId)?.name ??
                    "vínculo removido")
                : ""}
            </button>
            {onArchive && <button type="button" className={link} onClick={() => onArchive(f.id, !!f.receiptExpenseId)}>
              Adicionar à Documentação
            </button>}
            {edit && (!f.receiptExpenseId || a.spend) && (
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("Remover este arquivo?"))
                    save({ action: "removeFile", fileId: f.id });
                }}
              >
                Remover
              </button>
            )}
          </div>
        ))}
        {edit && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget),
                file = data.get("file") as File;
              if (file.size > 3000000) {
                setError("O arquivo deve ter até 3 MB.");
                return;
              }
              setError("");
              save(
                { action: "file", expenseId: data.get("receipt") || undefined },
                file,
              );
            }}
          >
            <label>
              Visibilidade
              <select className={control} name="receipt">
                <option value="">Equipe com acesso à tarefa</option>
                {a.spend &&
                  t.expenses?.map((e) => (
                    <option key={e.id} value={e.id}>
                      Comprovante restrito · {e.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block">
              Foto ou PDF de até 3 MB
              <input
                className={control}
                type="file"
                required
                name="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
              />
            </label>
            <Button variant="outline" disabled={busy}>
              Anexar
            </Button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <section>
        <h3 className="mb-2 font-semibold">Histórico</h3>
        {detail.data?.history.map((h) => (
          <p key={h.id} className="border-l-2 py-1 pl-3">
            {h.label}
            <small className="block text-muted-foreground">
              {member(b, h.actor)} ·{" "}
              {new Date(h.createdAt).toLocaleString("pt-BR", {
                timeZone: "America/Sao_Paulo",
              })}
            </small>
          </p>
        ))}
      </section>
    </div>
  );
}
