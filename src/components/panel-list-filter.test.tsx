import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { ContactType } from "@/types/contact";
import { settleCommittedText } from "@/lib/list-filter-text";
import { useListFilterState } from "@/hooks/useListFilterState";
import { listFilterKey, useListFilterStore, type ListFilterSnapshot } from "@/store/listFilterStore";

const pages: Array<[string, string]> = [
  ["../pages/VenueContacts.tsx", "contatos"],
  ["../pages/VenueNotifications.tsx", "notificacoes"],
  ["../pages/SendSuppliers.tsx", "parceiros"],
  ["../pages/OrganizationContracts.tsx", "contratos-pagina"],
  ["../pages/OrganizationPermissionsv2.tsx", "permissoes-email"],
  ["../pages/VenueLinkTree.tsx", "link-tree"],
  ["./venue/VenueLinkEditor.tsx", "redes"],
];

function read(relative: string) {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
}

function mount(listId: string, pathname: string, defaults: ListFilterSnapshot) {
  let value: ListFilterSnapshot | null = null;
  function Probe() {
    const [filter, setFilter] = useListFilterState(listId, defaults);
    value = filter;
    return (
      <button type="button" onClick={() => setFilter((current) => ({ ...current, searchInput: "" }))}>
        {String(filter.searchInput ?? filter.searchQuery ?? filter.query ?? filter.searchEmail ?? "")}
      </button>
    );
  }
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={[pathname]}>
      <Probe />
    </MemoryRouter>,
  );
  if (!value) throw new Error("filtro nao montou");
  return { html, value };
}

describe("barras proprias do painel", () => {
  beforeEach(() => {
    useListFilterStore.setState({ snapshots: {} });
  });

  it("contatos restauram busca, categoria, pagina e aba", () => {
    const defaults = {
      searchInput: "",
      searchTerm: "",
      category: "",
      page: 1,
      activeTab: ContactType.SUPPLIER,
    };
    const saved = {
      ...defaults,
      searchInput: "Ana",
      searchTerm: "Ana",
      category: "BUFFET",
      page: 3,
      activeTab: ContactType.TEAM_MEMBER,
    };
    useListFilterStore.getState().setSnapshot(listFilterKey("/venue/venue-1/contacts", "contatos"), saved);
    const view = mount("contatos", "/venue/venue-1/contacts?page=1", defaults);
    expect(view.value).toMatchObject(saved);
    expect(settleCommittedText(saved, saved.searchInput).page).toBe(3);
  });

  it("contratos da organizacao restauram a aba e a busca da pagina sem segundo campo", () => {
    const defaults = { activeTab: "clausulas", searchQuery: "" };
    useListFilterStore.getState().setSnapshot(listFilterKey("/org/1/contracts", "contratos-pagina"), {
      activeTab: "anexos",
      searchQuery: "",
    });
    const view = mount("contratos-pagina", "/org/1/contracts", defaults);
    expect(view.value).toEqual({ activeTab: "anexos", searchQuery: "" });
    const source = read("../pages/OrganizationContracts.tsx");
    expect(source).toContain('"contratos-pagina"');
    expect(source).not.toContain('listId="clausulas"');
    expect(source).not.toContain('listId="contratos"');
    expect(source).not.toContain('listId="anexos"');
  });

  it("apagar a busca grava vazio", () => {
    const key = listFilterKey("/venue/venue-1/notifications", "notificacoes");
    useListFilterStore.getState().setSnapshot(key, { searchInput: "", searchTerm: "", type: "", readFilter: "", page: 1 });
    const view = mount("notificacoes", "/venue/venue-1/notifications", {
      searchInput: "x",
      searchTerm: "x",
      type: "",
      readFilter: "",
      page: 1,
    });
    expect(view.value.searchInput).toBe("");
    expect(view.html).not.toContain(">x<");
  });

  it("visao geral e relatorio nao ganham esse store", () => {
    expect(read("../pages/VenueDashboard.tsx")).not.toContain("useListFilterState");
    expect(read("../pages/VenueReports.tsx")).not.toContain("useListFilterState");
  });

  it("cada barra do inventario usa o gancho", () => {
    for (const [file, listId] of pages) {
      const source = read(file);
      expect(source, file).toContain("useListFilterState");
      expect(source, file).toContain(`"${listId}"`);
    }
  });
});
