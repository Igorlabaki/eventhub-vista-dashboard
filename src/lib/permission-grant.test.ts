import { describe, expect, it } from "vitest";
import { omittedPermissionMessage, permissionGrantBody } from "./permission-grant";

describe("concessão por função", () => {
  it("escolhe a função pelo id e não manda a lista do navegador", () => {
    expect(permissionGrantBody({ kind: "function", functionId: "fn-1" })).toEqual({ functionId: "fn-1" });
  });

  it("personalizado manda as chaves escolhidas", () => {
    expect(permissionGrantBody({ kind: "custom", permissions: ["VIEW_VENUE_INFO"] })).toEqual({
      permissions: ["VIEW_VENUE_INFO"],
    });
  });

  it("mostra a chave que a casa não pôde conceder", () => {
    expect(omittedPermissionMessage(["CONFIRM_PROPOSAL_ATTENDANCE_LIST"])).toBe(
      "Fora da sua delegação: CONFIRM_PROPOSAL_ATTENDANCE_LIST",
    );
    expect(omittedPermissionMessage([])).toBe("");
  });
});
