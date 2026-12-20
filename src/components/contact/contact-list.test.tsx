import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ContactList } from "./contact-list";
import { ContactType, type Contact } from "@/types/contact";

describe("etiquetas de acesso na Equipe", () => {
  it("diferencia os três estados e omite WhatsApp para uma pessoa sem telefone", () => {
    const contacts: Contact[] = [
      { id: "1", name: "Gestora", type: ContactType.TEAM_MEMBER, accessStatus: "ADMIN", venueId: "casa" },
      { id: "2", name: "Operador", type: ContactType.TEAM_MEMBER, accessStatus: "USER", venueId: "casa" },
      { id: "3", name: "Arlete", type: ContactType.TEAM_MEMBER, accessStatus: "NO_ACCESS", venueId: "casa", whatsapp: null },
    ];
    const html = renderToStaticMarkup(
      <ContactList contacts={contacts} isLoading={false} hasPermission={false}
        onCreateClick={() => undefined} onEditClick={() => undefined} onDeleteClick={() => undefined} />,
    );
    expect(html).toContain(">Admin<");
    expect(html).toContain(">Usuário<");
    expect(html).toContain(">Sem acesso<");
    expect(html).toContain("Arlete");
    expect(html).not.toContain("Entrar em contato via WhatsApp");
  });
});
