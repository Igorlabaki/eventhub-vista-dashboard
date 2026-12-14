import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PermissionFunctionSelect } from "./PermissionFunctionSelect";

describe("seletor de função", () => {
  it("lista as funções e Personalizado", () => {
    const html = renderToStaticMarkup(
      <PermissionFunctionSelect
        functions={[{ id: "fn-1", name: "Recepção", permissions: ["VIEW_VENUE_CALENDAR"] }]}
        value="custom"
        onChange={() => undefined}
      />,
    );
    expect(html).toContain("Personalizado");
    expect(html).toContain("Recepção");
    expect(html).toContain("Personalizado marca um a um. Uma função aplica de uma vez o pacote que você criou.");
    expect(html).not.toContain("Estes acessos vêm de");
    expect(html).not.toContain("Admin");
    expect(html).not.toContain(">User<");
  });

  it("explica o pacote quando uma função está escolhida", () => {
    const html = renderToStaticMarkup(
      <PermissionFunctionSelect
        functions={[{ id: "fn-1", name: "Segurança", permissions: ["VIEW_VENUE_CALENDAR", "VIEW_VENUE_EVENTS", "CONFIRM_PROPOSAL_ATTENDANCE_LIST"] }]}
        value="fn-1"
        onChange={() => undefined}
      />,
    );
    expect(html).toContain("Estes acessos vêm de Segurança. Para mudar só esta pessoa, volte para Personalizado.");
    expect(html).toContain("Segurança · vê agenda e eventos, confirma presença");
  });
});
