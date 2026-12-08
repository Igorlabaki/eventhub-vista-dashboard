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
      {(choice) => <output>{choice?.name ?? "Formulário atual"}</output>}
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
});
