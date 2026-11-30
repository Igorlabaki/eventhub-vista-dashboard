import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createListFilterStore,
  listFilterKey,
  readListFilter,
  useListFilterStore,
} from "./listFilterStore";

const defaults = { q: "", page: 1, active: false, note: null as string | null };

describe("listFilterStore", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
  });

  it("chave ausente devolve o default", () => {
    const key = listFilterKey("/venue/1/budgets", "orcamentos");
    expect(readListFilter(useListFilterStore.getState().snapshots, key, defaults)).toEqual(defaults);
  });

  it("grava e le de volta", () => {
    const key = listFilterKey("/venue/1/budgets", "orcamentos");
    useListFilterStore.getState().setSnapshot(key, { ...defaults, q: "ana", page: 3 });
    expect(readListFilter(useListFilterStore.getState().snapshots, key, defaults)).toEqual({
      ...defaults,
      q: "ana",
      page: 3,
    });
  });

  it("dois listId no mesmo caminho nao compartilham o recorte", () => {
    const clausulas = listFilterKey("/org/1/contracts", "clausulas");
    const contratos = listFilterKey("/org/1/contracts", "contratos");
    useListFilterStore.getState().setSnapshot(clausulas, { ...defaults, q: "clausula" });
    useListFilterStore.getState().setSnapshot(contratos, { ...defaults, q: "contrato" });

    expect(readListFilter(useListFilterStore.getState().snapshots, clausulas, defaults).q).toBe("clausula");
    expect(readListFilter(useListFilterStore.getState().snapshots, contratos, defaults).q).toBe("contrato");
  });

  it("dois pathname nao compartilham o recorte", () => {
    const first = listFilterKey("/venue/1/budgets", "orcamentos");
    const second = listFilterKey("/venue/2/budgets", "orcamentos");
    useListFilterStore.getState().setSnapshot(first, { ...defaults, q: "casa-1" });

    expect(readListFilter(useListFilterStore.getState().snapshots, second, defaults)).toEqual(defaults);
    expect(readListFilter(useListFilterStore.getState().snapshots, first, defaults).q).toBe("casa-1");
  });

  it("campo novo ausente no snapshot cai no default", () => {
    const key = listFilterKey("/venue/1/budgets", "orcamentos");
    useListFilterStore.getState().setSnapshot(key, { q: "ana", page: 2, active: true, note: null });
    const withExtra = { ...defaults, sortBy: "name" };

    expect(readListFilter(useListFilterStore.getState().snapshots, key, withExtra)).toEqual({
      q: "ana",
      page: 2,
      active: true,
      note: null,
      sortBy: "name",
    });
  });

  it("vazio, zero e falso gravados nao voltam para o default", () => {
    const key = listFilterKey("/venue/1/budgets", "orcamentos");
    useListFilterStore.getState().setSnapshot(key, { q: "", page: 0, active: false, note: null });

    expect(readListFilter(useListFilterStore.getState().snapshots, key, { q: "x", page: 1, active: true, note: "n" })).toEqual({
      q: "",
      page: 0,
      active: false,
      note: null,
    });
  });

  it("reload simulado com store novo volta ao default", () => {
    const key = listFilterKey("/venue/1/budgets", "orcamentos");
    useListFilterStore.getState().setSnapshot(key, { ...defaults, q: "ana" });
    const reloaded = createListFilterStore();

    expect(readListFilter(reloaded.getState().snapshots, key, defaults)).toEqual(defaults);
  });

  it("a chave nao inclui a query", () => {
    expect(listFilterKey("/venue/1/budgets", "orcamentos")).toBe("/venue/1/budgets::orcamentos");
    expect(listFilterKey("/venue/1/budgets", "orcamentos")).not.toContain("?");
  });

  it("nao encontra sessionStorage, localStorage nem persist", () => {
    const store = readFileSync(fileURLToPath(new URL("./listFilterStore.ts", import.meta.url)), "utf8");
    const hook = readFileSync(fileURLToPath(new URL("../hooks/useListFilterState.ts", import.meta.url)), "utf8");
    expect(store).not.toMatch(/sessionStorage|localStorage|persist/);
    expect(hook).not.toMatch(/sessionStorage|localStorage|persist/);
  });
});
