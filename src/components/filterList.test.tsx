import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useListFilterStore } from "@/store/listFilterStore";

type CapturedInput = {
  value?: string;
  onChange?: (event: { target: { value: string } }) => void;
};

const captured = vi.hoisted(() => ({ current: null as CapturedInput | null }));

vi.mock("@/components/ui/input", () => ({
  Input: (props: CapturedInput) => {
    captured.current = props;
    return <input value={props.value} readOnly />;
  },
}));

import { FilterList } from "./filterList";

const items = [{ name: "Ana" }, { name: "Bruno" }];

const callers: Array<[string, string]> = [
  ["expense/expense-list.tsx", "despesas"],
  ["venue/VenuesList.tsx", "espacos"],
  ["../pages/OrganizationOwners.tsx", "proprietarios"],
  ["../pages/Dashboard.tsx", "organizacoes"],
  ["venue-rule/venue-rule-list.tsx", "regras"],
  ["venue-amenity/venue-amenity-list.tsx", "caracteristicas"],
  ["text/text-list.tsx", "textos"],
  ["question/question-list.tsx", "perguntas"],
  ["permissions/UserOrganizationList.tsx", "usuarios-organizacao"],
  ["permissions/VenuePermissionsList.tsx", "permissoes-espaco"],
  ["image/image-list.tsx", "imagens"],
  ["goal/GoalList.tsx", "metas"],
  ["contract/contracts/contract-list.tsx", "contratos"],
  ["contract/clauses/clause-list.tsx", "clausulas"],
  ["contract/attachments/attachment-list.tsx", "anexos"],
];

function mount(listId: string, pathname = "/org/1/contracts") {
  captured.current = null;
  let visible: string[] = [];
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={[pathname]}>
      <FilterList
        listId={listId}
        items={items}
        filterBy={(item, query) => item.name.toLowerCase().includes(query.toLowerCase())}
      >
        {(filtered) => {
          visible = filtered.map((item) => item.name);
          return <ul>{filtered.map((item) => <li key={item.name}>{item.name}</li>)}</ul>;
        }}
      </FilterList>
    </MemoryRouter>,
  );
  if (!captured.current?.onChange) throw new Error("input da busca nao montou");
  return { html, visible, input: captured.current };
}

describe("FilterList", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
    captured.current = null;
  });

  it("digitar, desmontar e montar devolve o texto", () => {
    mount("pessoas", "/org/1/people?page=2").input.onChange?.({ target: { value: "ana" } });
    const restored = mount("pessoas", "/org/1/people");
    expect(restored.input.value).toBe("ana");
    expect(restored.visible).toEqual(["Ana"]);
  });

  it("apagar deixa vazio", () => {
    mount("pessoas").input.onChange?.({ target: { value: "ana" } });
    mount("pessoas").input.onChange?.({ target: { value: "" } });
    const cleared = mount("pessoas");
    expect(cleared.input.value).toBe("");
    expect(cleared.visible).toEqual(["Ana", "Bruno"]);
  });

  it("dois listId no mesmo caminho nao compartilham texto", () => {
    mount("clausulas").input.onChange?.({ target: { value: "ana" } });
    mount("contratos").input.onChange?.({ target: { value: "bru" } });
    expect(mount("clausulas").input.value).toBe("ana");
    expect(mount("clausulas").visible).toEqual(["Ana"]);
    expect(mount("contratos").input.value).toBe("bru");
    expect(mount("contratos").visible).toEqual(["Bruno"]);
  });

  it("cada caller do inventario passa o listId indicado", () => {
    const component = readFileSync(fileURLToPath(new URL("./filterList.tsx", import.meta.url)), "utf8");
    expect(component).not.toMatch(/useState/);

    for (const [file, listId] of callers) {
      const source = readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8");
      expect(source, file).toContain(`listId="${listId}"`);
    }
  });

  it("o catálogo de serviços preserva a chave de filtro da rota", () => {
    const source = readFileSync(fileURLToPath(new URL("./service/service-list.tsx", import.meta.url)), "utf8");
    expect(source).toContain('useListFilterState("servicos", defaultCatalogFilters)');
  });
});
