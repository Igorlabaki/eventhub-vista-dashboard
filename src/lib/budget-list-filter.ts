import { amountRangeCommit } from "@/lib/budget-amount-range";
import type { ListFilterSnapshot } from "@/store/listFilterStore";

export type BudgetSortKey = "startDate" | "totalAmount" | "status" | "createdAt";
export type CreatedWithinDays = "" | "7" | "15" | "30" | "60";

export type BudgetListFilter = ListFilterSnapshot & {
  searchInput: string;
  searchTerm: string;
  whatsappInput: string;
  whatsappTerm: string;
  selectedYear: number;
  selectedMonth: number;
  selectedDay: number | "";
  statusFilter: "" | "open" | "closed";
  createdWithinDays: CreatedWithinDays;
  minAmountInput: string;
  maxAmountInput: string;
  minAmount: number | null;
  maxAmount: number | null;
  page: number;
  sortBy: BudgetSortKey;
  sortDir: "asc" | "desc";
  partnerContactId: string;
  sellerId?: string;
  partnerName: string;
};

export function budgetListFilterDefaults(now = new Date()): BudgetListFilter {
  return {
    searchInput: "",
    searchTerm: "",
    whatsappInput: "",
    whatsappTerm: "",
    selectedYear: now.getFullYear(),
    selectedMonth: now.getMonth(),
    selectedDay: "",
    statusFilter: "",
    createdWithinDays: "",
    minAmountInput: "",
    maxAmountInput: "",
    minAmount: null,
    maxAmount: null,
    page: 1,
    sortBy: "startDate",
    sortDir: "asc",
    partnerContactId: "",
    partnerName: "",
  };
}

export function settleBudgetText(
  state: BudgetListFilter,
  field: "search" | "whatsapp",
  raw: string,
): BudgetListFilter {
  const next = raw.trim();
  if (field === "search") {
    if (state.searchTerm === next) return state;
    return { ...state, searchTerm: next, page: 1 };
  }
  if (state.whatsappTerm === next) return state;
  return { ...state, whatsappTerm: next, page: 1 };
}

export function clearBudgetAmount(state: BudgetListFilter): BudgetListFilter {
  return { ...state, minAmountInput: "", maxAmountInput: "", minAmount: null, maxAmount: null };
}

export function changeBudgetMonth(state: BudgetListFilter, month: number): BudgetListFilter {
  return { ...clearBudgetAmount(state), selectedMonth: month, selectedDay: "", page: 1 };
}

export function changeBudgetYear(state: BudgetListFilter, year: number): BudgetListFilter {
  return { ...clearBudgetAmount(state), selectedYear: year, selectedDay: "", page: 1 };
}

export function commitBudgetAmounts(state: BudgetListFilter): { state: BudgetListFilter; error: string | null } {
  const next = amountRangeCommit(state.minAmountInput, state.maxAmountInput);
  if (next.error) return { state, error: next.error };
  const minAmount = next.minAmount ?? null;
  const maxAmount = next.maxAmount ?? null;
  if (minAmount === state.minAmount && maxAmount === state.maxAmount) return { state, error: null };
  return { state: { ...state, minAmount, maxAmount, page: 1 }, error: null };
}
