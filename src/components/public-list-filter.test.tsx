import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { EventFilterList } from "@/components/events/EventFilterList";
import { DataTable } from "@/components/ui/data-table";
import { useListFilterState } from "@/hooks/useListFilterState";
import { listFilterKey, useListFilterStore } from "@/store/listFilterStore";

function read(relative: string) {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

const widgets: Array<[string, string]> = [
  ["../pages/GuestList.tsx", "convidados"],
  ["../pages/WorkerList.tsx", "colaboradores"],
  ["../pages/ScheduleList.tsx", "programacao"],
  ["./ui/data-table.tsx", "data-table"],
  ["./ui/user-list.tsx", "user-list"],
  ["./owner/OwnersManager.tsx", "OwnersManager"],
  ["./events/EventFilterList.tsx", "EventFilterList"],
  ["./SearchFilterListByQueries.tsx", "SearchFilterListByQueries"],
];

describe("listas publicas e widgets", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
  });

  it("GuestList restaura a busca e nao restaura nome nem e-mail", () => {
    useListFilterStore.getState().setSnapshot(listFilterKey("/proposal/p1/guests", "convidados"), { search: "Ana" });
    const source = read("../pages/GuestList.tsx");
    expect(source).toContain('useListFilterState("convidados", { search: "" })');
    expect(source).toContain("value={search}");
    expect(source).toContain('const [name, setName] = useState("");');
    expect(source).toContain('const [email, setEmail] = useState("");');
    expect(source).not.toContain('const [search, setSearch] = useState');
    const stored = useListFilterStore.getState().snapshots[listFilterKey("/proposal/p1/guests", "convidados")];
    expect(stored).toEqual({ search: "Ana" });
    expect(stored).not.toHaveProperty("name");
    expect(stored).not.toHaveProperty("email");
    let search = "";
    function Probe() {
      const [filter] = useListFilterState("convidados", { search: "" });
      search = filter.search ?? "";
      return <input value={search} readOnly />;
    }
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/proposal/p1/guests"]}>
        <Probe />
      </MemoryRouter>,
    );
    expect(search).toBe("Ana");
    expect(html).toContain('value="Ana"');
  });

  it("colaborador e programacao guardam so a busca", () => {
    for (const file of ["../pages/WorkerList.tsx", "../pages/ScheduleList.tsx"]) {
      const source = read(file);
      expect(source, file).toContain("useListFilterState");
      expect(source, file).toContain("{ search: \"\" }");
      expect(source, file).toContain('const [name, setName] = useState("");');
      expect(source, file).not.toContain('const [search, setSearch] = useState');
    }
  });

  it("um widget desmonta e monta com o texto", () => {
    const key = listFilterKey("/org/1/events", "EventFilterList");
    useListFilterStore.getState().setSnapshot(key, { query: "ana" });
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/org/1/events"]}>
        <EventFilterList items={[]} filterBy={() => true}>
          {() => <span>lista</span>}
        </EventFilterList>
      </MemoryRouter>,
    );
    expect(html).toContain('value="ana"');

    useListFilterStore.getState().setSnapshot(key, { query: "" });
    const cleared = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/org/1/events"]}>
        <EventFilterList items={[]} filterBy={() => true}>
          {() => <span>lista</span>}
        </EventFilterList>
      </MemoryRouter>,
    );
    expect(cleared).toContain('value=""');
  });

  it("data-table, user-list, OwnersManager, EventFilterList e SearchFilterListByQueries leem o gancho", () => {
    useListFilterStore.getState().setSnapshot(listFilterKey("/org/1/table", "data-table"), { searchQuery: "mesa" });
    const table = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/org/1/table"]}>
        <DataTable
          data={[{ id: "1", name: "Mesa" }]}
          columns={[{ header: "Nome", accessorKey: "name" }]}
          searchable
          keyExtractor={(item) => item.id}
        />
      </MemoryRouter>,
    );
    expect(table).toContain('value="mesa"');

    for (const [file, listId] of widgets) {
      const source = read(file);
      expect(source, file).toContain("useListFilterState");
      expect(source, file).toContain(`"${listId}"`);
    }
  });
});
