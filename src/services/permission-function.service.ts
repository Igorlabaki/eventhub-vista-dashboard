import { api } from "@/lib/axios";
import type { PermissionFunctionOption } from "@/components/permissions/PermissionFunctionSelect";
import type { TeamChoice } from "./venue-access.service";

export type AppliedFunction = {
  user: { permissions: string[] } | null;
  omitted: string[];
};

const listPath = (organizationId: string) => `/organization/${encodeURIComponent(organizationId)}/permission-function`;

export const permissionFunctionService = {
  async list(organizationId: string): Promise<PermissionFunctionOption[]> {
    const response = await api.get<PermissionFunctionOption[]>(listPath(organizationId));
    return response.data;
  },
  async create(organizationId: string, body: { name: string; permissions: string[] }) {
    const response = await api.post<PermissionFunctionOption>(listPath(organizationId), body);
    return response.data;
  },
  async apply(venueId: string, userId: string, functionId: string, mode: "venue" | "organization", revision?: string, team?: TeamChoice) {
    const response = await api.post<AppliedFunction>(
      `/venues/${encodeURIComponent(venueId)}/access-users/${encodeURIComponent(userId)}/function`,
      { functionId, mode, team },
      revision ? { headers: { "If-Match": revision } } : undefined,
    );
    return response.data;
  },
};
