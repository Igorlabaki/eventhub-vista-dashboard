import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CategoryCatalogForm, CategoryCatalogSurface, RentalCatalogDialog } from "./rental-catalog-editor";
import { ProposalType } from "@/types/proposal";
import { RentalDraft } from "@/services/rental-categories.service";

const draft: RentalDraft = {
  name: "Filmagem",
  proposalType: ProposalType.PRODUCTION,
  unit: "PER_HOUR",
  stay: false,
  rateCents: 30000,
  minimumCents: 120000,
  minimumMinutes: 60,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
};

function form(weekdays: number[] = draft.weekdays) {
  return renderToStaticMarkup(
    <CategoryCatalogForm
      editor={{ kind: "category", category: { name: "Filmagem" } as never, draft: { ...draft, weekdays } }}
      categories={[{ id: "eventos", name: "Eventos" }]}
      saving={false}
      onDraft={() => undefined}
      onCopy={() => undefined}
      onCancel={() => undefined}
      onSubmit={() => undefined}
    />,
  );
}

describe("formulário de categoria de locação", () => {
  it("mostra os três blocos e os valores do print", () => {
    const html = form();
    expect(html).toContain("Categoria");
    expect(html).toContain("Cobrança");
    expect(html).toContain("Dias");
    expect(html).toContain("value=\"Filmagem\"");
    expect(html).toContain("value=\"300,00\"");
    expect(html).toContain("value=\"1.200,00\"");
    expect(html).toContain("value=\"60\"");
    expect(html).toContain("Cobra pelo menos este tempo, mesmo se a locação for mais curta.");
    expect(html).toContain("Valor mínimo da locação, independente das horas.");
    expect(html).toContain("Todos");
    expect(html).toContain("Salvar categoria");
    expect(html).toContain("Cancelar");
    expect(html).not.toContain("Escolha ao menos um dia.");
    expect(html).not.toContain("Copiar adicionais");
  });

  it("pede um dia quando nenhum está marcado", () => {
    const html = form([]);
    expect(html).toContain("Escolha ao menos um dia.");
    expect(html).toContain("disabled");
  });

  it("abre nova categoria na página, fora do modal", () => {
    const catalog = {
      editor: { kind: "category", draft },
      categories: [{ id: "eventos", name: "Eventos" }],
      saving: false,
      error: "",
      setEditor: () => undefined,
      submitCategory: () => undefined,
    } as never;
    const page = renderToStaticMarkup(<CategoryCatalogSurface catalog={catalog} />);
    const dialog = renderToStaticMarkup(<RentalCatalogDialog catalog={catalog} />);
    expect(page).toContain("Nova categoria");
    expect(page).toContain("Configure a locação oferecida pelo espaço.");
    expect(page).toContain("Nome da categoria");
    expect(page).toContain("Copiar adicionais, descontos e pisos");
    expect(dialog).not.toContain("Nova categoria");
    expect(dialog).not.toContain("Nome da categoria");
  });
});
