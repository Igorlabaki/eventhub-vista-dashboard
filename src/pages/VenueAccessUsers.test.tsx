import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { AccessForm } from "./VenueAccessUsers";
import type { VenueAccessUser } from "@/services/venue-access.service";

const person: VenueAccessUser = {
  userId: "user-1",
  name: "Andressa Soares",
  role: "Segurança",
  permissions: ["VIEW_VENUE_CALENDAR", "VIEW_VENUE_CONFIG"],
  revision: "1",
  canEdit: true,
  canRevoke: true,
};

function render(node: ReactNode) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>,
  );
}

describe("permissões do usuário na página", () => {
  it("abre no lugar da lista, no visual de criar função", () => {
    const html = render(
      <AccessForm
        action={{ kind: "details", user: person }}
        venueId="venue-1"
        actorId="actor-1"
        venueName="AR756"
        delegable={["VIEW_VENUE_CALENDAR", "VIEW_VENUE_EVENTS"]}
        functions={[{ id: "fn-1", name: "Segurança", permissions: ["VIEW_VENUE_CALENDAR"] }]}
        pending={false}
        onClose={() => undefined}
        onRevoke={() => undefined}
        onConfirm={() => undefined}
      />,
    );
    expect(html).toContain("Andressa Soares");
    expect(html).toContain("Voltar");
    expect(html).toContain("Permissões em <strong>AR756</strong>");
    expect(html).toContain("O que esta função vê no espaço");
    expect(html).toContain("Abre as telas da casa. Ver não permite alterar.");
    expect(html).toContain("Marcar todos");
    expect(html).toContain("Limpar");
    expect(html).toContain("Agenda");
    expect(html).toContain("Datas ocupadas e livres.");
    expect(html).toContain("Salvar permissões");
    expect(html).toContain("Revogar acesso");
    expect(html).toContain("Ver Configuracoes");
    expect(html).not.toContain("perderá o acesso");
    expect(html).not.toContain("role=\"dialog\"");
  });

  it("sem edição, a página só consulta", () => {
    const html = render(
      <AccessForm
        action={{ kind: "details", user: { ...person, canEdit: false, canRevoke: false } }}
        venueId="venue-1"
        actorId="actor-1"
        venueName="AR756"
        delegable={["VIEW_VENUE_CALENDAR", "VIEW_VENUE_EVENTS"]}
        functions={[]}
        pending={false}
        onClose={() => undefined}
        onRevoke={() => undefined}
        onConfirm={() => undefined}
      />,
    );
    expect(html).toContain("Agenda");
    expect(html).toContain("Voltar");
    expect(html).not.toContain("Salvar permissões");
    expect(html).not.toContain("Marcar todos");
    expect(html).not.toContain("Revogar acesso");
  });
});
