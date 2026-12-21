import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import VenueDocumentation from "./VenueDocumentation";

vi.mock("@/components/DashboardLayout", () => ({
  DashboardLayout: ({ children, title, subtitle }: { children: ReactNode; title?: string; subtitle?: string }) =>
    <main>{title && <h1>{title}</h1>}{subtitle && <p>{subtitle}</p>}{children}</main>,
}));

const scope = ["venue-documentation", "venue-a", "member-a", "EDIT_VENUE_DOCUMENTATION"];
const access = vi.hoisted(() => ({ edit: true, manage: false }));
vi.mock("@/components/documentation/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/documentation/api")>();
  return {
    ...original,
    useDocumentation: () => ({
      scope: ["venue-documentation", "venue-a", "member-a", "EDIT_VENUE_DOCUMENTATION"],
      capabilities: access,
    }),
    useDocumentationFolders: () => ({
      isSuccess: true,
      data: { pages: [{ folders: [{ id: "company", name: "Empresa", restricted: true, createdAt: "2025-01-01" }] }] },
    }),
  };
});

function renderPage() {
  const client = new QueryClient();
  client.setQueryData([...scope, "summary", null], { folders: 1, files: 24, restrictedFolders: 1 });
  client.setQueryData([...scope, "entries", null, "", undefined, "recent"], {
    pageParams: [""],
    pages: [{ breadcrumbs: [], nextCursor: null, items: [
      { id: "invoice", name: "Nota fiscal.xml", format: "xml", createdAt: "2025-01-01", path: [] },
    ] }],
  });
  return renderToStaticMarkup(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={["/venue/venue-a/documentation"]}>
      <Routes><Route path="/venue/:id/documentation" element={<VenueDocumentation />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>);
}

describe("Redesign da Documentação", () => {
  it("abre direto pelos indicadores e mantém pastas antes de arquivos na tabela", () => {
    access.edit = true;
    access.manage = true;
    const html = renderPage();
    expect(html.match(/<h1[^>]*>/g)).toEqual(['<h1 class="sr-only">']);
    expect(html).not.toContain("Gerencie os arquivos do espaço");
    expect(html).toContain('aria-label="Indicadores da pasta"');
    expect(html).toContain(">24</dd>");
    expect(html).toContain("Pastas restritas");
    const filters = html.match(/<form[^>]*aria-label="Filtros da Documentação"[^>]*>[\s\S]*?<\/form>/)?.[0];
    expect(filters).toContain("Nova pasta");
    expect(filters).toContain("Enviar arquivos");
    expect(filters).toContain("Lixeira");
    expect(html).toContain("<table");
    expect(html.indexOf("Empresa")).toBeLessThan(html.indexOf("Nota fiscal.xml"));
    expect(html).not.toContain('aria-label="Caminho da pasta"');
  });

  it("mantém filtros e contagens para quem só pode consultar", () => {
    access.edit = false;
    access.manage = false;
    const html = renderPage();
    expect(html).toContain("Todos os tipos");
    expect(html).toContain("Nota fiscal.xml");
    expect(html).not.toContain("Nova pasta");
    expect(html).not.toContain("Enviar arquivos");
    expect(html).not.toContain("Lixeira");
  });
});
