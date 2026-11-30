import { useCallback, useRef, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import {
  listFilterKey,
  readListFilter,
  useListFilterStore,
  type ListFilterSnapshot,
} from "@/store/listFilterStore";

function sameSnapshot(left: ListFilterSnapshot, right: ListFilterSnapshot) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  return leftKeys.every((field) => left[field] === right[field]);
}

export function useListFilterState<T extends ListFilterSnapshot>(listId: string, defaults: T) {
  const { pathname } = useLocation();
  const key = listFilterKey(pathname, listId);
  const defaultsRef = useRef(defaults);
  defaultsRef.current = defaults;
  const cache = useRef<{ key: string; value: T } | null>(null);

  const getSnapshot = useCallback(() => {
    const snapshots = useListFilterStore.getState().snapshots;
    const value = readListFilter(snapshots, key, defaultsRef.current);
    const hit = cache.current;
    if (hit && hit.key === key && sameSnapshot(hit.value, value)) return hit.value;
    cache.current = { key, value };
    return value;
  }, [key]);

  const value = useSyncExternalStore(useListFilterStore.subscribe, getSnapshot, getSnapshot);

  const setValue = useCallback((next: T | ((prev: T) => T)) => {
    const currentDefaults = defaultsRef.current;
    const prev = readListFilter(useListFilterStore.getState().snapshots, key, currentDefaults);
    const resolved = typeof next === "function" ? next(prev) : next;
    useListFilterStore.getState().setSnapshot(key, resolved);
  }, [key]);

  return [value, setValue] as const;
}
