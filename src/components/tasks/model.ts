export const categories = [
  "Manutenção",
  "Limpeza e organização",
  "Compras",
  "Melhorias",
  "Documentação",
  "Administrativo",
  "Outros",
];
export const priority = ["", "Baixa", "Média", "Alta"];
export const statuses = {
  PENDING: "Pendente",
  IN_PROGRESS: "Em andamento",
  DONE: "Concluída",
};
export const costs = {
  UNKNOWN: "Não informado",
  NONE: "Sem despesa",
  LINKED: "Com despesa",
  REVIEW: "Revisar gasto",
};
export interface Expense {
  id: string;
  name: string;
  category: string;
  amount: number;
  paymentDate: string;
}
export interface Task {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  priority: number;
  assigneeId: string | null;
  eventId?: string | null;
  due: string | null;
  estimate?: number | null;
  status: keyof typeof statuses;
  cost: keyof typeof costs;
  archived: boolean;
  version: number;
  createdAt: string;
  completedDay: string | null;
  hasExpenses: boolean;
  expenses?: Expense[];
}
export interface Board {
  tasks: Task[];
  today: string;
  members: { id: string; username: string }[];
  events: { id: string; title: string; startDate: string; proposalId?: string | null }[];
  access: {
    actor: string;
    venueId: string;
    edit: boolean;
    money: boolean;
    spend: boolean;
    events: boolean;
  };
}
export type Detail = {
  history: { id: string; actor: string; label: string; createdAt: string }[];
  files: { id: string; name: string; receiptExpenseId: string | null }[];
};
export const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const day = (s: string) => s.slice(0, 10).split("-").reverse().join("/");
export const member = (b: Board, id: string | null) =>
  b.members.find((m) => m.id === id)?.username ??
  (id ? "Ex-membro" : "Sem responsável");
export const sum = (t: Task, month = "") =>
  (t.expenses ?? []).reduce(
    (n, e) =>
      n + (e.paymentDate.startsWith(month) ? Math.round(e.amount * 100) : 0),
    0,
  );
export const open = (t: Task) => !t.archived && t.status !== "DONE";
export const late = (t: Task, today: string) =>
  open(t) && !!t.due && t.due < today;
export const upcoming = (t: Task, today: string) =>
  open(t) &&
  !!t.due &&
  t.due >= today &&
  Date.parse(t.due) - Date.parse(today) <= 7 * 86400000;
export const ordered = (a: Task, b: Task) =>
  (a.due ?? "9999-99").localeCompare(b.due ?? "9999-99") ||
  b.priority - a.priority ||
  b.createdAt.localeCompare(a.createdAt) ||
  a.id.localeCompare(b.id);
export function selectTasks(b: Board, p: URLSearchParams) {
  const get = (k: string) => p.get(k) || "";
  const month = b.today.slice(0, 7),
    who = get("who"),
    q = get("q").trim().toLocaleLowerCase("pt-BR");
  const proposalDates = get("proposal") ? new Set(b.events.filter(e => e.proposalId === get("proposal")).map(e => e.id)) : null;
  const context = b.tasks.filter(
    (t) =>
      (!q ||
        (t.title + " " + (t.description ?? ""))
          .toLocaleLowerCase("pt-BR")
          .includes(q)) &&
      (!who ||
        (who === "none"
          ? !t.assigneeId
          : t.assigneeId === (who === "mine" ? b.access.actor : who))) &&
      (!get("priority") || String(t.priority) === get("priority")) &&
      (!get("category") || t.category === get("category")) &&
      (!proposalDates || (!!t.eventId && proposalDates.has(t.eventId))) &&
      (!get("event") || t.eventId === get("event")) &&
      (!get("cost") || t.cost === get("cost")) &&
      (!get("from") || (!!t.due && t.due >= get("from"))) &&
      (!get("to") || (!!t.due && t.due <= get("to"))),
  );
  const done = (t: Task) =>
    t.status === "DONE" && t.completedDay?.startsWith(month);
  const groups: Record<string, Task[]> = {
    open: context.filter(open),
    all: context.filter((t) => !t.archived),
    archived: context.filter((t) => t.archived),
    pending: context.filter((t) => open(t) && t.status === "PENDING"),
    started: context.filter((t) => open(t) && t.status === "IN_PROGRESS"),
    late: context.filter((t) => late(t, b.today)),
    soon: context.filter((t) => upcoming(t, b.today)),
    done: context.filter((t) => !t.archived && t.status === "DONE"),
    month: context.filter((t) => !t.archived && done(t)),
    free: context.filter((t) => done(t) && t.cost === "NONE"),
    review: context.filter((t) => t.cost === "REVIEW"),
    spent: context.filter((t) =>
      t.expenses?.some((e) => e.paymentDate.startsWith(month)),
    ),
  };
  const key = Object.prototype.hasOwnProperty.call(groups, get("view"))
    ? get("view")
    : "open";
  return { groups, key, rows: [...groups[key]].sort(ordered), month };
}
export const control =
  "mt-1 block w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-primary";
export const link =
  "text-sm font-medium text-primary underline-offset-4 hover:underline";
