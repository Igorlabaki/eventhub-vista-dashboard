import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import {
  budgetListFilterDefaults,
  changeBudgetMonth,
  commitBudgetAmounts,
  settleBudgetText,
} from "@/lib/budget-list-filter";
import { changeEventMonth, eventListFilterDefaults, eventSliderValue, settleEventSearch } from "@/lib/event-list-filter";
import { useListFilterState } from "@/hooks/useListFilterState";
import { listFilterKey, useListFilterStore } from "@/store/listFilterStore";

function restoredBudget() {
  let value: BudgetListFilter | null = null;
  function Probe() {
    const [filter] = useListFilterState("orcamentos", budgetListFilterDefaults(new Date(2026, 10, 1)));
    value = filter;
    return <span>{filter.page}</span>;
  }
  renderToStaticMarkup(
    <MemoryRouter initialEntries={["/venue/venue-1/budgets?id=1"]}>
      <Probe />
    </MemoryRouter>,
  );
  if (!value) throw new Error("filtro de orcamentos nao montou");
  return value;
}

describe("filtro de orcamentos e eventos", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
  });

  it("snapshot de orcamentos restaura pagina maior que 1 sem zerar", () => {
    const saved = {
      ...budgetListFilterDefaults(new Date(2026, 10, 1)),
      searchInput: "Ana",
      searchTerm: "Ana",
      whatsappInput: "(11) 98888-7777",
      whatsappTerm: "(11) 98888-7777",
      page: 4,
    };
    useListFilterStore.getState().setSnapshot(listFilterKey("/venue/venue-1/budgets", "orcamentos"), saved);
    const restored = restoredBudget();
    expect(restored.page).toBe(4);
    expect(settleBudgetText(restored, "search", restored.searchInput).page).toBe(4);
    expect(settleBudgetText(restored, "whatsapp", restored.whatsappInput).page).toBe(4);
  });

  it("troca de mes zera minimo e maximo", () => {
    const current = {
      ...budgetListFilterDefaults(),
      minAmountInput: "R$ 10,00",
      maxAmountInput: "R$ 20,00",
      minAmount: 10,
      maxAmount: 20,
      page: 3,
      selectedDay: 5,
    };
    expect(changeBudgetMonth(current, 1)).toMatchObject({
      selectedMonth: 1,
      selectedDay: "",
      minAmountInput: "",
      maxAmountInput: "",
      minAmount: null,
      maxAmount: null,
      page: 1,
    });
  });

  it("faixa invalida nao vira valor aplicado", () => {
    const current = { ...budgetListFilterDefaults(), minAmount: 10, maxAmount: 20, page: 3, minAmountInput: "abc", maxAmountInput: "1" };
    const committed = commitBudgetAmounts(current);
    expect(committed.error).toBeTruthy();
    expect(committed.state.minAmount).toBe(10);
    expect(committed.state.maxAmount).toBe(20);
    expect(committed.state.page).toBe(3);
  });

  it("eventos restauram piso commitado sem o rascunho do slider", () => {
    const saved = { ...eventListFilterDefaults(new Date(2026, 10, 1)), amountFloorCommit: 5000, page: 2, searchInput: "Ana", searchTerm: "Ana" };
    useListFilterStore.getState().setSnapshot(listFilterKey("/venue/venue-1/events", "eventos"), saved);
    let commit: number | null = null;
    function Probe() {
      const [filter] = useListFilterState("eventos", eventListFilterDefaults(new Date(2026, 10, 1)));
      commit = filter.amountFloorCommit;
      return <span>{String(filter.amountFloorCommit)}</span>;
    }
    renderToStaticMarkup(
      <MemoryRouter initialEntries={["/venue/venue-1/events"]}>
        <Probe />
      </MemoryRouter>,
    );
    expect(commit).toBe(5000);
    expect(eventSliderValue(null, commit, 0)).toBe(5000);
    expect(saved).not.toHaveProperty("sliderDraft");
    expect(settleEventSearch(saved, saved.searchInput).page).toBe(2);
    expect(changeEventMonth(saved, 0).amountFloorCommit).toBeNull();
  });

  it("nome e WhatsApp nao aparecem em chamada de storage", () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { setItem, getItem: vi.fn(), removeItem: vi.fn() });
    vi.stubGlobal("sessionStorage", { setItem, getItem: vi.fn(), removeItem: vi.fn() });
    const saved = {
      ...budgetListFilterDefaults(),
      searchInput: "Ana",
      searchTerm: "Ana",
      whatsappInput: "11988887777",
      whatsappTerm: "11988887777",
    };
    useListFilterStore.getState().setSnapshot(listFilterKey("/venue/venue-1/budgets", "orcamentos"), saved);
    expect(setItem).not.toHaveBeenCalled();
    expect(JSON.stringify(useListFilterStore.getState())).toContain("Ana");
    vi.unstubAllGlobals();
  });
});
