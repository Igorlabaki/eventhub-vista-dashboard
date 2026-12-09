import { describe, it, expect } from "vitest";
import { Board, Task, selectTasks, sum } from "./model";
const base = {
  id: "1",
  title: "Portão",
  priority: 2,
  status: "PENDING",
  cost: "UNKNOWN",
  archived: false,
  createdAt: "2026-12-01",
  assigneeId: "u",
} as Task;
const select = (tasks: Task[], query = "") =>
  selectTasks(
    { tasks, today: "2026-12-08", access: { actor: "u" } } as Board,
    new URLSearchParams(query),
  );
describe("Tarefas do espaço", () => {
  it("vence hoje sem atraso e deixa as sem prazo por último", () => {
    const tasks = [
      base,
      ...["2026-12-08", "2026-12-07", "2026-12-15", "2026-12-16"].map(
        (due) => ({ ...base, due, id: due }),
      ),
    ];
    const { groups, rows } = select(tasks);
    expect(groups.late.map((t) => t.due)).toEqual(["2026-12-07"]);
    expect(groups.soon.map((t) => t.due)).toEqual(["2026-12-08", "2026-12-15"]);
    expect(rows[4]).toBe(base);
  });
  it("combina responsável, busca e prioridade sem perder os contadores", () => {
    const result = select(
      [base, { ...base, assigneeId: "x" }, { ...base, priority: 1 }],
      "q=PORTÃO&who=mine&priority=2&view=done",
    );
    expect(result.rows).toHaveLength(0);
    expect(result.groups.pending).toEqual([base]);
  });
  it("inclui arquivadas nos gastos, usa pagamento e distingue revisão de custo zero", () => {
    const t = {
      ...base,
      status: "DONE",
      archived: true,
      completedDay: "2026-12-01",
      cost: "REVIEW",
      expenses: [
        { amount: 150, paymentDate: "2026-11-30" },
        { amount: 200, paymentDate: "2026-12-01" },
      ],
    } as Task;
    expect(sum(t)).toBe(35000);
    expect(sum(t, "2026-12")).toBe(20000);
    const { groups } = select([t]);
    expect(groups.spent).toEqual([t]);
    expect(groups.review).toEqual([t]);
    expect(groups.free).toEqual([]);
    expect(groups.open).toEqual([]);
  });
});
