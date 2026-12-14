import { describe, expect, it } from "vitest";
import {
  Permissions,
  proposalEditPermissions,
  proposalViewPermissions,
  venueEditPermissions,
  venueViewPermissions,
} from "@/types/permissions";
import {
  accessCountLabel,
  canCreateFunction,
  functionChosenCopy,
  functionPackagePhrase,
  permissionFunctionGroups,
  permissionFunctionKeys,
  withGroup,
} from "./permission-function-form";

const choices = [...venueViewPermissions, ...venueEditPermissions, ...proposalViewPermissions, ...proposalEditPermissions]
  .map((item) => item.enum)
  .filter((key) => key !== Permissions.VIEW_VENUE_CONFIG);

describe("catálogo da função", () => {
  it("cobre os acessos do formulário antigo e deixa configuração de fora", () => {
    expect(new Set(permissionFunctionKeys())).toEqual(new Set(choices));
    expect(permissionFunctionKeys()).not.toContain(Permissions.VIEW_VENUE_CONFIG);
  });

  it("marcar a edição não marca a visualização", () => {
    const edit = permissionFunctionGroups.find((group) => group.id === "venue-change")!;
    const next = withGroup([], edit.items.map((item) => item.key), true);
    expect(next).not.toContain(Permissions.VIEW_VENUE_CALENDAR);
    expect(next).toContain(Permissions.EDIT_VENUE_CALENDAR);
  });

  it("resume o pacote a partir dos acessos salvos", () => {
    expect(functionPackagePhrase("Segurança", [
      Permissions.VIEW_VENUE_CALENDAR,
      Permissions.VIEW_VENUE_EVENTS,
      Permissions.CONFIRM_PROPOSAL_ATTENDANCE_LIST,
    ])).toBe("Segurança · vê agenda e eventos, confirma presença");
  });

  it("só libera criar com nome e ao menos um acesso", () => {
    expect(canCreateFunction("  ", [Permissions.VIEW_VENUE_CALENDAR])).toBe(false);
    expect(canCreateFunction("Segurança", [])).toBe(false);
    expect(canCreateFunction(" Segurança ", [Permissions.VIEW_VENUE_CALENDAR])).toBe(true);
    expect(accessCountLabel(1)).toBe("1 acesso neste pacote");
    expect(accessCountLabel(12)).toBe("12 acessos neste pacote");
    expect(functionChosenCopy("Segurança")).toBe(
      "Estes acessos vêm de Segurança. Para mudar só esta pessoa, volte para Personalizado.",
    );
  });
});
