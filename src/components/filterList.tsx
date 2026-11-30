import { Input } from "@/components/ui/input";
import { useListFilterState } from "@/hooks/useListFilterState";

interface FilterListProps<T> {
  listId: string;
  items: T[];
  filterBy: (item: T, query: string) => boolean;
  placeholder?: string;
  children: (filtered: T[]) => React.ReactNode;
}

export function FilterList<T>({
  listId,
  items,
  filterBy,
  placeholder = "Buscar...",
  children,
}: FilterListProps<T>) {
  const [state, setState] = useListFilterState(listId, { q: "" });
  const search = state.q ?? "";
  const filtered = items.filter((item) => filterBy(item, search));

  return (
    <div>
      <Input
        type="text"
        placeholder={placeholder}
        value={search}
        onChange={(event) => setState({ q: event.target.value })}
        className="mb-4 w-full"
      />
      {children(filtered)}
    </div>
  );
}
