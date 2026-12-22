import { ErrorFeedback } from "@/components/ui/error-feedback";
import { ContentSkeleton } from "@/components/ui/content-skeleton";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/axios";
import { expenseCategoryOptions } from "@/components/expense/expense-categories";
import { expenseTrafficSourceOptions } from "@/components/expense/expense-traffic-source";
import {
  Board,
  Task,
  Expense,
  categories,
  control,
  day,
  money,
  priority,
  sum,
} from "./model";
import { url, useScope } from "./queries";

export type Save = (body: Record<string, unknown>, file?: File) => void;
type Props = { b: Board; save: Save; busy: boolean };
export function TaskForm({
  b,
  t,
  save,
  busy,
  event,
  requireEvent,
}: { t?: Task; event: string; requireEvent: boolean } & Props) {
  const version = useRef(t?.version).current;
  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const read = (key: string) => String(f.get(key) ?? "").trim() || null;
        const fields = {
          title: read("title"),
          description: read("description"),
          category: read("category"),
          priority: Number(read("priority")),
          due: read("due"),
          assigneeId: read("assigneeId"),
          ...(b.access.events ? { eventId: read("eventId") } : {}),
          ...(b.access.money
            ? {
                estimate: read("estimate")
                  ? Math.round(Number(read("estimate")) * 100)
                  : null,
              }
            : {}),
        };
        save(t ? { action: "edit", fields, version } : { fields });
      }}
    >
      <label className="block">
        Título
        <input
          autoFocus
          required
          pattern=".*\S.*"
          maxLength={160}
          name="title"
          className={control}
          placeholder="Ex. Arrumar o portão"
          defaultValue={t?.title}
        />
      </label>
      <details open={!!t || !!event || requireEvent}>
        <summary className="cursor-pointer font-medium text-primary">
          Adicionar detalhes
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            Descrição
            <textarea
              maxLength={5000}
              className={control}
              name="description"
              defaultValue={t?.description ?? ""}
            />
          </label>
          <label>
            Prioridade
            <select
              name="priority"
              className={control}
              defaultValue={t?.priority ?? 2}
            >
              {priority.slice(1).map((v, i) => (
                <option key={v} value={i + 1}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Prazo
            <input
              type="date"
              name="due"
              className={control}
              defaultValue={t?.due ?? ""}
            />
          </label>
          <label>
            Categoria
            <select
              name="category"
              className={control}
              defaultValue={t?.category ?? ""}
            >
              <option value="">Sem categoria</option>
              {categories.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Responsável
            <select
              name="assigneeId"
              className={control}
              defaultValue={t?.assigneeId ?? ""}
            >
              <option value="">Sem responsável</option>
              {b.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.username}
                </option>
              ))}
            </select>
          </label>
          {b.access.money && (
            <label>
              Estimativa (R$)
              <input
                type="number"
                min="0"
                max="21474836.47"
                step="0.01"
                name="estimate"
                className={control}
                defaultValue={t?.estimate == null ? "" : t.estimate / 100}
              />
            </label>
          )}
          {b.access.events && (
            <label>
              Evento
              <select
                required={requireEvent}
                name="eventId"
                className={control}
                defaultValue={t ? (t.eventId ?? "") : event}
              >
                <option value="">{requireEvent ? "Selecione uma data do evento" : "Sem evento"}</option>
                {b.events.map((v) => (
                  <option key={v.id} value={v.id}>
                    {day(v.startDate)} · {v.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </details>
      <Button disabled={busy} className="w-full">
        {t ? "Salvar alterações" : "Criar tarefa"}
      </Button>
    </form>
  );
}

function Existing({
  venue,
  selected,
  choose,
}: {
  venue: string;
  selected: Expense[];
  choose: (items: Expense[]) => void;
}) {
  const [q, setQ] = useState(""),
    [page, setPage] = useState(0);
  const scope = useScope(venue);
  const list = useQuery({
    queryKey: [...scope.key, "eligible", q, page],
    queryFn: async () =>
      (
        await api.get<Expense[]>(url(venue) + "/eligible-expenses", {
          params: { q, page },
        })
      ).data,
  });
  return (
    <div className="space-y-2">
      <label>
        Buscar por nome
        <input
          className={control}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Somente despesas avulsas com data e sem outra tarefa vinculada.
      </p>
      {list.isLoading ? (
        <ContentSkeleton label="Buscando vínculos…" blocks={["h-8","h-8","h-8"]} />
      ) : list.isError ? (
        <ErrorFeedback error={list.error} fallback="Não foi possível buscar vínculos da tarefa." onRetry={() => void list.refetch()} />
      ) : !list.data?.length ? (
        "Nenhuma despesa encontrada."
      ) : null}
      <div className="max-h-52 overflow-auto">
        {list.data?.slice(0, 20).map((x) => (
          <label
            key={x.id}
            className="flex cursor-pointer items-center gap-3 border-b py-2"
          >
            <input
              type="checkbox"
              checked={selected.some((s) => s.id === x.id)}
              onChange={(e) =>
                choose(
                  e.target.checked
                    ? [...selected, x]
                    : selected.filter((s) => s.id !== x.id),
                )
              }
            />
            <span className="flex-1">
              {x.name}
              <small className="block">
                {day(x.paymentDate)} ·{" "}
                {
                  expenseCategoryOptions.find((o) => o.value === x.category)
                    ?.display
                }
              </small>
            </span>
            {money(Math.round(x.amount * 100))}
          </label>
        ))}
      </div>
      {(page > 0 || (list.data?.length ?? 0) > 20) && (
        <div className="flex justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Anterior
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={(list.data?.length ?? 0) <= 20}
            onClick={() => setPage(page + 1)}
          >
            Próxima
          </Button>
        </div>
      )}
    </div>
  );
}
export function ExpenseDecision({
  b,
  t,
  save,
  busy,
  mode,
}: Props & { t: Task; mode: "complete" | "expenses" | "review" }) {
  const version = useRef(t.version).current;
  const finish = mode === "complete",
    add = mode === "expenses";
  const [choice, setChoice] = useState(""),
    [selected, setSelected] = useState<Expense[]>([]);
  const [category, setCategory] = useState(
      t.category === "Manutenção" ? "MAINTENANCE" : "",
    ),
    [amount, setAmount] = useState("");
  const extra =
    choice === "new"
      ? Math.round(Number(amount) * 100)
      : choice === "existing"
        ? selected.reduce((n, x) => n + Math.round(x.amount * 100), 0)
        : 0;
  const options = [
    ...(!add
      ? [
          [
            "keep",
            t.hasExpenses
              ? "Manter as despesas já vinculadas"
              : "Não, sem despesa",
          ],
        ]
      : []),
    ...(b.access.spend
      ? [
          ["new", "Cadastrar nova despesa"],
          ["existing", "Vincular despesa existente"],
        ]
      : []),
    ...(finish ? [["later", "Registrar depois · revisar gasto"]] : []),
  ];
  const verb = finish ? " e concluir" : "";
  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const expenses =
          choice === "new"
            ? [
                {
                  name: f.get("name"),
                  description: f.get("description"),
                  cents: extra,
                  paymentDate: f.get("paymentDate"),
                  category,
                  trafficSource: f.get("trafficSource"),
                },
              ]
            : [];
        const expenseIds =
          choice === "existing" ? selected.map((x) => x.id) : [];
        save({
          action: mode,
          version,
          answer:
            choice === "later"
              ? "REVIEW"
              : choice === "keep" && !t.hasExpenses
                ? "NONE"
                : "LINKED",
          expenses,
          expenseIds,
        });
      }}
    >
      {b.access.money && (
        <p>
          {t.estimate != null ? "Estimativa " + money(t.estimate) + " · " : ""}
          Vinculado {money(sum(t))}
        </p>
      )}
      {t.expenses?.map((expense) => (
        <p key={expense.id} className="text-sm text-muted-foreground">
          {expense.name} · {day(expense.paymentDate)} · {money(Math.round(expense.amount * 100))}
        </p>
      ))}
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">
          {add
            ? "Como deseja adicionar o gasto?"
            : t.hasExpenses
              ? "Houve mais alguma despesa?"
              : "Essa tarefa gerou despesa?"}
        </legend>
        {options.map(([value, label]) => (
          <label
            key={value}
            className={
              "flex cursor-pointer items-center gap-3 rounded-lg border p-3 " +
              (choice === value ? "border-primary bg-primary/5" : "")
            }
          >
            <input
              type="radio"
              name="choice"
              value={value}
              checked={choice === value}
              onChange={() => setChoice(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      {choice === "new" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            Nome da despesa
            <input
              className={control}
              name="name"
              defaultValue={t.title}
              required
              maxLength={191}
            />
          </label>
          <label>
            Quanto custou? (R$)
            <input
              className={control}
              type="number"
              min="0.01"
              max="21474836.47"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            Data do pagamento
            <input
              className={control}
              type="date"
              name="paymentDate"
              required
              defaultValue={b.today}
            />
          </label>
          <label>
            Categoria da despesa
            <select
              required
              className={control}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Selecione</option>
              {expenseCategoryOptions.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.display}
                </option>
              ))}
            </select>
          </label>
          {category === "ADVERTISING" && (
            <label>
              Canal
              <select required name="trafficSource" className={control}>
                <option value="">Selecione</option>
                {expenseTrafficSourceOptions.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.display}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="sm:col-span-2">
            Descrição opcional
            <input className={control} name="description" maxLength={191} />
          </label>
        </div>
      )}
      {choice === "existing" && (
        <Existing
          venue={b.access.venueId}
          selected={selected}
          choose={setSelected}
        />
      )}
      {b.access.money && extra > 0 && (
        <p className="rounded-lg bg-muted p-3">
          A acrescentar {money(extra)} ·{" "}
          <strong>Total {money(sum(t) + extra)}</strong>
        </p>
      )}
      <Button
        className="w-full"
        disabled={
          busy || !choice || (choice === "existing" && !selected.length)
        }
      >
        {choice === "new"
          ? "Salvar despesa" + verb
          : choice === "existing"
            ? "Vincular" + verb
            : choice === "later"
              ? "Concluir para revisão"
              : finish
                ? t.hasExpenses
                  ? "Concluir tarefa"
                  : "Concluir sem despesa"
                : "Confirmar"}
      </Button>
    </form>
  );
}
