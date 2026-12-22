import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ServiceChoicesSkeleton } from "@/components/proposal/DashboardServiceChoices";
import { RentalCategoryPicker } from "@/components/proposal/RentalCategoryPicker";
import ProposalOptionPoll from "./ProposalOptionPoll";
import PublicEventReview from "./PublicEventReview";
import SellerPortal from "./SellerPortal";

function page(node: ReactNode, path = "/") {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);
}

describe("skeleton no lugar do texto Carregando", () => {
  it("mostra as linhas de serviço", () => {
    const html = renderToStaticMarkup(<ServiceChoicesSkeleton />);
    expect(html).toContain("animate-pulse");
    expect(html).toContain("sr-only");
    expect(html.match(/animate-pulse/g)).toHaveLength(4);
  });

  it("mostra ossos de locação enquanto as opções não chegam", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RentalCategoryPicker venueId="venue">{() => null}</RentalCategoryPicker>
      </QueryClientProvider>,
    );
    expect(html).toContain("animate-pulse");
    expect(html).toContain("sr-only");
    expect(html).not.toContain("<p role=\"status\">Carregando opções de locação…</p>");
  });

  it("representa o questionário público enquanto a avaliação abre", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/avaliacao/amostra"]}>
          <Routes>
            <Route path="/avaliacao/:token" element={<PublicEventReview />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(html).toContain('role="status" aria-busy="true"');
    expect(html).toContain('<span class="sr-only">Carregando avaliação…</span>');
    expect(html.match(/animate-pulse/g)).toHaveLength(6);
  });

  it("mostra a enquete em skeleton neutro", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/enquete/poll-1"]}>
          <Routes>
            <Route path="/enquete/:id" element={<ProposalOptionPoll />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(html).toContain("animate-pulse");
    expect(html).toContain("sr-only");
    expect(html).not.toContain("<p role=\"status\">Carregando enquete…</p>");
  });

  it("não usa a tela de acesso negado enquanto o painel do vendedor carrega", () => {
    const html = page(
      <Routes>
        <Route path="/espaco/:id/painel-vendedor" element={<SellerPortal />} />
      </Routes>,
      "/espaco/casa/painel-vendedor",
    );
    expect(html).toContain("animate-pulse");
    expect(html).toContain("sr-only");
    expect(html).not.toContain("Acesso indisponível");
    expect(html).toContain("EventHub");
    expect(html).not.toMatch(/<p(?:\s|>)/);
  });
});
