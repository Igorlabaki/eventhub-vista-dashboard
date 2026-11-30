import { create, type StoreApi, type UseBoundStore } from "zustand";

export type ListFilterScalar = string | number | boolean | null;
export type ListFilterSnapshot = Record<string, ListFilterScalar>;

export interface ListFilterState {
  snapshots: Record<string, ListFilterSnapshot>;
  setSnapshot: (key: string, next: ListFilterSnapshot) => void;
}

export function listFilterKey(pathname: string, listId: string) {
  return `${pathname}::${listId}`;
}

function isScalar(value: unknown): value is ListFilterScalar {
  return value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

export function readListFilter<T extends ListFilterSnapshot>(
  snapshots: Record<string, ListFilterSnapshot>,
  key: string,
  defaults: T,
): T {
  const stored = snapshots[key];
  if (!stored) return defaults;

  const next = { ...defaults };
  for (const field of Object.keys(defaults)) {
    if (Object.prototype.hasOwnProperty.call(stored, field) && isScalar(stored[field])) {
      next[field] = stored[field] as T[string];
    }
  }
  return next;
}

function sanitize(snapshot: ListFilterSnapshot): ListFilterSnapshot {
  const next: ListFilterSnapshot = {};
  for (const [field, value] of Object.entries(snapshot)) {
    if (isScalar(value)) next[field] = value;
  }
  return next;
}

export function createListFilterStore() {
  return create<ListFilterState>((set) => ({
    snapshots: {},
    setSnapshot: (key, next) => {
      set((state) => ({
        snapshots: { ...state.snapshots, [key]: sanitize(next) },
      }));
    },
  }));
}

export const useListFilterStore: UseBoundStore<StoreApi<ListFilterState>> = createListFilterStore();
