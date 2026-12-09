import { Link } from "react-router-dom";
import { day, link } from "./model";
import { useTaskSummary } from "./queries";
export function TaskPanel({ id }: { id: string }) {
  const b = useTaskSummary(id);
  if (!b) return null;
  const base = "/venue/" + id + "/tasks";
  const { due } = b;
  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Tarefas do espaço</h2>
        <Link className={link} to={base}>
          Ver todas
        </Link>
      </div>
      <div className="my-2 flex gap-4 text-sm">
        <Link className="text-red-700" to={base + "?view=late"}>
          {b.overdue} atrasadas
        </Link>
        <Link to={base + "?view=soon"}>Hoje e próximos 7 dias</Link>
      </div>
      {due.slice(0, 5).map((t) => (
        <Link
          className="flex justify-between gap-3 border-t py-2 text-sm hover:underline"
          key={t.id}
          to={base + "?task=" + t.id}
        >
          <span className="truncate">{t.title}</span>
          <span>{day(t.due!)}</span>
        </Link>
      ))}
      {!due.length && (
        <p className="text-sm text-muted-foreground">
          Nenhuma tarefa com prazo próximo ou em atraso.
        </p>
      )}
    </section>
  );
}
