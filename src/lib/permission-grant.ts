export type PermissionGrant =
  | { kind: "function"; functionId: string }
  | { kind: "custom"; permissions: string[] };

export function permissionGrantBody(grant: PermissionGrant): { functionId: string } | { permissions: string[] } {
  if (grant.kind === "function") return { functionId: grant.functionId };
  return { permissions: grant.permissions };
}

export function omittedPermissionMessage(omitted: string[]): string {
  if (omitted.length === 0) return "";
  return `Fora da sua delegação: ${omitted.join(", ")}`;
}
