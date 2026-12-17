import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RentalCategoryPicker } from "./RentalCategoryPicker";
import { rentalCatalogKey, RentalChoice } from "@/services/rental-categories.service";
import { ProposalType } from "@/types/proposal";

function renderPicker(choices: RentalChoice[]) {
  const client = new QueryClient();
  client.setQueryData([...rentalCatalogKey("venue"), "public"], choices);
  return renderToStaticMarkup(<QueryClientProvider client={client}>
    <RentalCategoryPicker venueId="venue" isPublic>
      {(choice, categoryField) => (
        <>
          <output>{choice?.name ?? "Formulário atual"}</output>
          <section aria-label="Informações do evento">{categoryField}</section>
        </>
      )}
    </RentalCategoryPicker>
  </QueryClientProvider>);
}

describe("categorias públicas de locação", () => {
  it("preserva o formulário atual quando o espaço ainda não oferece categorias", () => {
    const html = renderPicker([]);
    expect(html).toContain("Formulário atual");
    expect(html).not.toContain("Categoria de locação");
  });

  it("usa o nome que o espaço cadastrou e seleciona a única opção", () => {
    const html = renderPicker([{
      id: "editorial", name: "Ensaio editorial", unit: "PER_HOUR", proposalType: ProposalType.PRODUCTION,
      stay: false, weekdays: [1, 2, 3, 4, 5],
    }]);
    expect(html).toContain("Ensaio editorial · por hora");
    expect(html).toContain("<output>Ensaio editorial</output>");
  });

  it("permite escolher Evento ou Filmagem quando o espaço publica ambas", () => {
    const html = renderPicker([
      { id: "event", name: "Evento", unit: "PER_PERSON", proposalType: ProposalType.EVENT, stay: false, weekdays: [0] },
      { id: "film", name: "Filmagem", unit: "PER_HOUR", proposalType: ProposalType.PRODUCTION, stay: false, weekdays: [1, 2, 3, 4] },
    ]);
    expect(html).toMatch(/<section aria-label="Informações do evento">.*Categoria de locação.*<\/section>/);
    expect(html).toContain('value="event"');
    expect(html).toContain("Evento · por pessoa");
    expect(html).toContain('value="film"');
    expect(html).toContain("Filmagem · por hora");
  });
});
