import { notifySuccess } from "@/lib/user-feedback";
import { useArchiveOffer } from "@/components/documentation/useArchiveOffer";
import { useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  CircleOff,
  Plus,
  Receipt,
  Search,
  SlidersHorizontal,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/axios";
import { useExpenseStore } from "@/store/expenseStore";
import {
  Board,
  categories,
  control,
  costs,
  day,
  late,
  link,
  member,
  money,
  priority,
  selectTasks,
  statuses,
  sum,
} from "@/components/tasks/model";
import { useBoard, url } from "@/components/tasks/queries";
import { TaskForm, ExpenseDecision, Save } from "@/components/tasks/TaskForms";
import { TaskDetail, Mode } from "@/components/tasks/TaskDetail";

export default function VenueTasks() {
  const { id = "" } = useParams();
  const board = useBoard(id);
  return (
    <DashboardLayout
      title="Tarefas"
      subtitle="Organize o que precisa ser feito no espaço"
    >
      {board.isError ? (
        <Button variant="outline" onClick={() => board.refetch()}>
          Erro ao carregar. Tentar novamente
        </Button>
      ) : board.data ? (
        <Workspace key={id + board.data.access.actor} b={board.data} />
      ) : (
        <TasksSkeleton />
      )}
    </DashboardLayout>
  );
}
function TasksSkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Carregando tarefas</span>
      <div className="space-y-4">
        {[1, 2].map((row) => (
          <div key={row} className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-20 rounded-2xl" />
            ))}
          </div>
        ))}
      </div>
      <div className="rounded-2xl border bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-10 min-w-0 flex-1 rounded-full" />
          <Skeleton className="h-10 w-40 rounded-full" />
          <Skeleton className="h-10 w-32 rounded-full" />
        </div>
      </div>
      <div className="space-y-4 rounded-2xl border bg-white p-4">
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="flex items-center gap-3">
            <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
const views = {
  open: "Abertas",
  all: "Todas",
  pending: "Pendentes",
  started: "Em andamento",
  late: "Atrasadas",
  soon: "Hoje e próximos 7 dias",
  done: "Concluídas",
  month: "Concluídas no mês",
  review: "Revisar gasto",
  archived: "Arquivadas",
  spent: "Gastos no mês",
  free: "Sem custo no mês",
};
const modes = {
  new: "Nova tarefa",
  edit: "Editar tarefa",
  detail: "Detalhes",
  complete: "Concluir tarefa",
  expenses: "Adicionar despesa",
  review: "Revisar gasto",
};
function Workspace({ b }: { b: Board }) {
  const [p, set] = useSearchParams(),
    client = useQueryClient(),
    { toast } = useToast();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const opener = useRef<HTMLElement | null>(null);
  const sending = useRef(false),
    retry = useRef({ signature: "", key: "" });
  const a = b.access,
    id = a.venueId,
    { groups, key, rows, month } = selectTasks(b, p);
  const dates = p.get("proposal") ? b.events.filter(e => e.proposalId === p.get("proposal")) : b.events;
  const canCreate = a.edit && (!p.get("proposal") || dates.length > 0);
  const t = b.tasks.find((x) => x.id === p.get("task"));
  const raw = p.get("mode") || "detail",
    mode: Mode = Object.prototype.hasOwnProperty.call(modes, raw)
      ? (raw as Mode)
      : "detail";
  const visible =
    mode === "new"
      ? canCreate
      : !!t && (mode === "detail" || (a.edit && !t.archived));
  const update = (name: string, value: string) => {
    const next = new URLSearchParams(p);
    next.delete("page");
    if (value) next.set(name, value);
    else next.delete(name);
    set(next, { replace: true });
  };
  function show(m?: Mode, task = t?.id) {
    if (m && !visible && document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
    setError("");
    const next = new URLSearchParams(p);
    next.delete("task");
    next.delete("mode");
    if (m) {
      next.set("mode", m);
      if (task && m !== "new") next.set("task", task);
    }
    set(next, { replace: true });
  }
  const archive = useArchiveOffer(id);
  function offerTaskFile(fileId: string, restricted: boolean) {
    archive.show({
      origin: "Anexo salvo na tarefa.",
      sources: [{ id: fileId, kind: restricted ? "TASK_EXPENSE_RECEIPT" : "TASK_FILE", restricted }],
    });
  }
  const save: Save = async (body, file) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    const creating = mode === "new",
      path =
        url(id) +
        (creating ? "" : "/" + t!.id + (file ? "/files" : "/actions"));
    const payload = { version: creating ? undefined : t!.version, ...body };
    const signature = JSON.stringify([
      path,
      payload,
      file?.name,
      file?.lastModified,
      file?.size,
    ]);
    try {
      if (retry.current.signature !== signature)
        retry.current = { signature, key: crypto.randomUUID() };
      const command = { ...payload, operation: retry.current.key };
      const form = new FormData();
      if (file) {
        form.append("command", JSON.stringify(command));
        form.append("file", file);
      }
      const result = await api.post<{ id: string; fileId?: string }>(
        path,
        file ? form : command,
        file
          ? { headers: { "Content-Type": "multipart/form-data" } }
          : undefined,
      );
      retry.current.signature = "";
      if (file && result.data.fileId) offerTaskFile(result.data.fileId, Boolean(body.expenseId));
      else if (file) setError("O anexo foi salvo. Abra Anexos privados para adicioná-lo à Documentação.");
      await client.invalidateQueries({ queryKey: ["tasks", id] });
      if (
        a.money &&
        ["complete", "review", "expenses", "unlink"].includes(
          String(body.action),
        )
      ) {
        useExpenseStore.setState({ expenseAnalysis: null });
        void useExpenseStore.getState().fetchExpenses(id);
      }
      const completed = body.action === "complete";
      notifySuccess({ title: file ? "Anexo salvo." : completed ? "Tarefa concluída." : creating ? "Tarefa criada." : "Tarefa atualizada." });
      if (creating || completed || body.action === "archive") show();
      else show("detail", result.data.id);
    } catch (e) {
      setError(
        (isAxiosError(e) && e.response?.data?.message) ||
          "Não foi possível salvar. Confira a conexão e tente novamente.",
      );
      if (isAxiosError(e) && e.response?.status === 409)
        void client.invalidateQueries({ queryKey: ["tasks", id] });
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };
  const pages = Math.max(1, Math.ceil(rows.length / 15)),
    page = Math.max(1, Math.min(pages, Math.floor(Number(p.get("page"))) || 1));
  const card = (
    v: keyof typeof views,
    value: string | number,
    label: string,
    Icon: LucideIcon,
    iconClass: string,
    sub?: string,
  ) => (
    <button
      key={v}
      type="button"
      aria-pressed={key === v}
      onClick={() => update("view", v)}
      className={
        "flex w-full items-center gap-3 rounded-2xl border bg-white px-5 py-4 text-left transition hover:border-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 " +
        (key === v ? "border-violet-400 ring-2 ring-violet-200" : "")
      }
    >
      <span
        aria-hidden="true"
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-muted-foreground">{label}</span>
        <strong
          className={
            "mt-0.5 block text-2xl font-semibold tracking-tight tabular-nums " +
            (v === "late" && value ? "text-red-700" : "")
          }
        >
          {value}
        </strong>
        {sub && (
          <span className="mt-0.5 block text-xs text-muted-foreground">{sub}</span>
        )}
      </span>
    </button>
  );
  const statusCards: {
    view: "pending" | "late" | "month";
    icon: LucideIcon;
    iconClass: string;
  }[] = [
    { view: "pending", icon: Circle, iconClass: "bg-violet-100 text-violet-600" },
    { view: "late", icon: AlertCircle, iconClass: "bg-red-100 text-red-600" },
    { view: "month", icon: CheckCircle2, iconClass: "bg-emerald-100 text-emerald-600" },
  ];
  const filter = (name: string, label: string, options: string[][]) => (
    <label>
      {label}
      <select
        className={control}
        value={p.get(name) ?? ""}
        onChange={(e) => update(name, e.target.value)}
      >
        <option value="">Qualquer</option>
        {options.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
  const create = (
    <Button onClick={() => show("new")}>
      <Plus className="mr-1 h-4 w-4" />
      Nova tarefa
    </Button>
  );
  return (
    <div className="space-y-5">
      {p.get("proposal") && (
        <p className="text-sm text-muted-foreground">
          Filtro pelas datas deste evento · {dates.length ? dates.map(e => day(e.startDate)).join(", ") : "Nenhuma data vinculada. Limpe os filtros para criar uma tarefa geral."}
        </p>
      )}
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {statusCards.map(({ view, icon, iconClass }) =>
            card(view, groups[view].length, views[view], icon, iconClass),
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {a.money &&
            card(
              "open",
              money(groups.open.reduce((n, x) => n + (x.estimate ?? 0), 0)),
              "Estimativa das abertas",
              Wallet,
              "bg-emerald-100 text-emerald-600",
              groups.open.filter((x) => x.estimate == null).length +
                " sem estimativa",
            )}
          {a.money &&
            card(
              "spent",
              money(groups.spent.reduce((n, x) => n + sum(x, month), 0)),
              "Gastos com tarefas no mês",
              Receipt,
              "bg-violet-100 text-violet-600",
              "Inclui arquivadas",
            )}
          {card(
            "free",
            groups.free.length,
            "Resolvidas sem custo no mês",
            CircleOff,
            "bg-violet-100 text-violet-600",
            "Inclui arquivadas",
          )}
        </div>
      </div>
      {groups.review.length > 0 && (
        <button className={link} onClick={() => update("view", "review")}>
          Revisar gastos ({groups.review.length})
        </button>
      )}
      <div role="group" aria-label="Filtros de tarefas" className="rounded-2xl border bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 grow">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <input
              aria-label="Buscar tarefas"
              placeholder="Buscar por título ou descrição"
              className={control + " mt-0 pl-9"}
              value={p.get("q") ?? ""}
              onChange={(e) => update("q", e.target.value)}
            />
          </label>
          <select
            aria-label="Exibir tarefas"
            className="rounded-md border bg-background px-3 py-2 text-sm"
            value={key}
            onChange={(e) => update("view", e.target.value)}
          >
            {Object.entries(views)
              .filter(([v]) => a.money || v !== "spent")
              .map(([v, label]) => (
                <option key={v} value={v}>
                  {label} ({groups[v].length})
                </option>
              ))}
          </select>
          <button className={link} onClick={() => set({})}>
            Limpar filtros
          </button>
          {canCreate && <div className="ml-auto">{create}</div>}
        </div>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium">
            <SlidersHorizontal className="mr-2 inline h-4 w-4" />
            Mais filtros
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filter("who", "Responsável", [
              ["mine", "Minhas"],
              ["none", "Sem responsável"],
              ...b.members.map((m) => [m.id, m.username]),
            ])}
            {filter(
              "priority",
              "Prioridade",
              priority.slice(1).map((v, i) => [String(i + 1), v]),
            )}
            {filter(
              "category",
              "Categoria",
              categories.map((v) => [v, v]),
            )}
            {filter("cost", "Situação do gasto", Object.entries(costs))}
            {a.events &&
              filter(
                "event",
                "Evento",
                dates.map((e) => [e.id, day(e.startDate) + " · " + e.title]),
              )}
            {["from", "to"].map((k) => (
              <label key={k}>
                {k === "from" ? "Prazo a partir de" : "Prazo até"}
                <input
                  type="date"
                  className={control}
                  value={p.get(k) ?? ""}
                  onChange={(e) => update(k, e.target.value)}
                />
              </label>
            ))}
          </div>
        </details>
      </div>
      <section className="overflow-hidden rounded-2xl border bg-white">
        {!rows.length && (
          <div className="space-y-3 p-10 text-center">
            <p>
              {b.tasks.length
                ? "Nenhuma tarefa neste filtro."
                : "O que precisa ser resolvido no espaço?"}
            </p>
            {!b.tasks.length && canCreate ? (
              <Button onClick={() => show("new")}>Criar primeira tarefa</Button>
            ) : (
              <button className={link} onClick={() => set({})}>
                Limpar filtros
              </button>
            )}
          </div>
        )}
        {rows.slice((page - 1) * 15, page * 15).map((x) => (
          <article
            key={x.id}
            className="flex items-start gap-3 border-t px-4 py-4 first:border-t-0 hover:bg-muted/40"
          >
            <button
              className="mt-1 text-primary disabled:text-muted-foreground"
              disabled={!a.edit || x.archived || x.status === "DONE"}
              aria-label={"Concluir " + x.title}
              onClick={() => show("complete", x.id)}
            >
              {x.status === "DONE" ? <CheckCircle2 /> : <Circle />}
            </button>
            <button
              onClick={() => show("detail", x.id)}
              className="flex min-w-0 flex-1 flex-col gap-2 text-left md:flex-row md:items-center md:justify-between"
            >
              <span className="min-w-0">
                <strong className="block break-words">{x.title}</strong>
                <span className="text-sm text-muted-foreground">
                  {member(b, x.assigneeId)} · {x.category ?? "Sem categoria"} ·{" "}
                  {statuses[x.status]}
                  {x.archived ? " · Arquivada" : ""}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-3 text-sm md:justify-end">
                <span
                  className={
                    "rounded-full px-2 py-1 text-xs " +
                    [
                      "",
                      "bg-slate-100 text-slate-700",
                      "bg-blue-50 text-blue-800",
                      "bg-orange-100 text-orange-900",
                    ][x.priority]
                  }
                >
                  {priority[x.priority]}
                </span>
                <span
                  className={late(x, b.today) ? "font-medium text-red-700" : ""}
                >
                  {late(x, b.today) ? "Atrasada · " : ""}
                  {x.due ? day(x.due) : "Sem prazo"}
                </span>
                {x.cost === "REVIEW" && (
                  <b className="text-amber-700">Revisar gasto</b>
                )}
                {a.money && (
                  <span className="text-right">
                    {key === "spent"
                      ? money(sum(x, month)) + " no mês"
                      : x.hasExpenses
                        ? money(sum(x))
                        : x.estimate != null
                          ? "Previsto " + money(x.estimate)
                          : costs[x.cost]}
                  </span>
                )}
              </span>
            </button>
          </article>
        ))}
        {pages > 1 && (
          <div className="flex items-center justify-center gap-4 border-t p-3">
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => update("page", String(page - 1))}
            >
              Anterior
            </Button>
            {page}/{pages}
            <Button
              variant="outline"
              disabled={page === pages}
              onClick={() => update("page", String(page + 1))}
            >
              Próxima
            </Button>
          </div>
        )}
      </section>
      <Dialog
        open={visible}
        onOpenChange={(v) => {
          if (!v && !busy) show();
        }}
      >
        <DialogContent onCloseAutoFocus={(event) => {
          if (opener.current?.isConnected) {
            event.preventDefault();
            opener.current.focus();
          }
        }} className="max-h-[90dvh] w-[94vw] overflow-y-auto rounded-xl sm:max-w-xl">
          <DialogTitle className="break-words pr-7">
            {mode === "detail" ? t?.title : modes[mode]}
          </DialogTitle>
          <DialogDescription
            className={mode === "new" || mode === "detail" ? "sr-only" : ""}
          >
            {t?.title ?? "Cadastre uma pendência do espaço"}
          </DialogDescription>
          {error && (
            <p
              className="sticky top-0 z-10 rounded-md bg-red-50 p-3 text-sm text-red-800"
              role="alert"
            >
              {error}
            </p>
          )}
          {visible &&
            (mode === "new" || mode === "edit" ? (
              <TaskForm
                key={t?.id ?? "new"}
                b={{...b, events: dates}}
                requireEvent={!!p.get("proposal") && mode === "new"}
                t={mode === "edit" ? t : undefined}
                event={p.get("event") ?? (p.get("proposal") && dates.length === 1 ? dates[0].id : "")}
                save={save}
                busy={busy}
              />
            ) : t && mode === "detail" ? (
              <TaskDetail
                key={t.version}
                b={b}
                t={t}
                save={save}
                busy={busy}
                show={show}
                onArchive={archive.canArchive ? offerTaskFile : undefined}
              />
            ) : (
              t && (
                <ExpenseDecision
                  key={t.id + mode}
                  b={b}
                  t={t}
                  save={save}
                  busy={busy}
                  mode={mode as "complete" | "expenses" | "review"}
                />
              )
            ))}
          {!busy && (
            <button className={link} onClick={() => show()}>
              {mode === "detail" ? "Fechar" : "Cancelar"}
            </button>
          )}
        </DialogContent>
      </Dialog>
      {archive.dialog}
    </div>
  );
}
