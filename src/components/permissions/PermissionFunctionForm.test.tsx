import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { PermissionFunctionForm } from "./PermissionFunctionForm";

describe("formulário de função", () => {
  it("abre como página, com a copy e o criar desligado", () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <PermissionFunctionForm organizationId="org-1" onCancel={() => undefined} />
      </QueryClientProvider>,
    );
    expect(html).toContain("Nova função");
    expect(html).toContain("Este atalho guarda os acessos marcados abaixo.");
    expect(html).toContain("Nome da função");
    expect(html).toContain("O trabalho da pessoa. Ex.: Recepção, Segurança, Financeiro.");
    expect(html).toContain("Abre as telas da casa. Ver não permite alterar.");
    expect(html).toContain("0 acessos neste pacote");
    expect(html).toContain("disabled");
    expect(html).not.toContain("apply");
  });
});
