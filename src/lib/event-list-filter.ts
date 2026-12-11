import type { ListFilterSnapshot } from "@/store/listFilterStore";

export type EventSortKey = "startDate" | "totalAmount" | "status" | "createdAt";

export type EventListFilter = ListFilterSnapshot & {
  searchInput: string;
  searchTerm: string;
  selectedYear: number;
  selectedMonth: number;
  selectedDay: number | "";
  amountFloorCommit: number | null;
  page: number;
  sortBy: EventSortKey;
  sortDir: "asc" | "desc";
  partnerContactId: string;
  sellerId?: string;
  partnerName: string;
};

export function eventListFilterDefaults(now = new Date()): EventListFilter {
  return {
    searchInput: "",
    searchTerm: "",
    selectedYear: now.getFullYear(),
    selectedMonth: now.getMonth(),
    selectedDay: "",
    amountFloorCommit: null,
    page: 1,
    sortBy: "startDate",
    sortDir: "asc",
    partnerContactId: "",
    partnerName: "",
  };
}

export function settleEventSearch(state: EventListFilter, raw: string): EventListFilter {
  const next = raw.trim();
  if (state.searchTerm === next) return state;
  return { ...state, searchTerm: next, page: 1 };
}

export function clearEventAmount(state: EventListFilter): EventListFilter {
  return { ...state, amountFloorCommit: null };
}

export function changeEventMonth(state: EventListFilter, month: number): EventListFilter {
  return { ...clearEventAmount(state), selectedMonth: month, selectedDay: "", page: 1 };
}

export function changeEventYear(state: EventListFilter, year: number): EventListFilter {
  return { ...clearEventAmount(state), selectedYear: year, selectedDay: "", page: 1 };
}

export function eventSliderValue(draft: number | null, commit: number | null, floor: number) {
  return draft ?? commit ?? floor;
}
