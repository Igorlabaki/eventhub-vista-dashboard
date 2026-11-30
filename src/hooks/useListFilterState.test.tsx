import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { useListFilterState } from "./useListFilterState";
import { listFilterKey, useListFilterStore, type ListFilterSnapshot } from "@/store/listFilterStore";

const defaults = { q: "", page: 1 };

function mount(pathname: string, listId: string, initial: ListFilterSnapshot = defaults) {
  let api: {
    value: ListFilterSnapshot;
    setValue: (next: ListFilterSnapshot | ((prev: ListFilterSnapshot) => ListFilterSnapshot)) => void;
  } | null = null;

  function Probe() {
    const [value, setValue] = useListFilterState(listId, initial);
    api = { value, setValue };
    return <span>{String(value.q)}</span>;
  }

  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={[pathname]}>
      <Probe />
    </MemoryRouter>,
  );
  if (!api) throw new Error("gancho nao montou");
  return { html, api };
}

describe("useListFilterState", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
  });

  it("chave ausente devolve o default e ignora a query", () => {
    const view = mount("/venue/1/budgets?page=4&q=ana", "orcamentos");
    expect(view.api.value).toEqual(defaults);
    expect(useListFilterStore.getState().snapshots).toEqual({});
  });

  it("grava e le de volta no mesmo pathname", () => {
    const first = mount("/venue/1/budgets?page=4", "orcamentos");
    first.api.setValue((prev) => ({ ...prev, q: "ana", page: 3 }));

    const second = mount("/venue/1/budgets", "orcamentos");
    expect(second.api.value).toEqual({ q: "ana", page: 3 });
    expect(useListFilterStore.getState().snapshots[listFilterKey("/venue/1/budgets", "orcamentos")]).toEqual({
      q: "ana",
      page: 3,
    });
  });

  it("dois listId no mesmo caminho nao compartilham o texto", () => {
    const clausulas = mount("/org/1/contracts?aba=1", "clausulas");
    clausulas.api.setValue({ q: "clausula", page: 1 });
    const contratos = mount("/org/1/contracts?aba=1", "contratos");
    contratos.api.setValue({ q: "contrato", page: 2 });

    expect(mount("/org/1/contracts", "clausulas").api.value.q).toBe("clausula");
    expect(mount("/org/1/contracts", "contratos").api.value).toEqual({ q: "contrato", page: 2 });
  });

  it("dois pathname nao compartilham o recorte", () => {
    mount("/venue/1/budgets", "orcamentos").api.setValue({ q: "casa-1", page: 2 });

    expect(mount("/venue/2/budgets?x=1", "orcamentos").api.value).toEqual(defaults);
    expect(mount("/venue/1/budgets", "orcamentos").api.value).toEqual({ q: "casa-1", page: 2 });
  });

  it("campo novo ausente no snapshot cai no default", () => {
    mount("/venue/1/budgets", "orcamentos").api.setValue({ q: "ana", page: 4 });
    const withSort = mount("/venue/1/budgets", "orcamentos", { q: "", page: 1, sortBy: "name" });

    expect(withSort.api.value).toEqual({ q: "ana", page: 4, sortBy: "name" });
  });
});
