import { api } from "@/lib/axios";

export type VenueAccessUser = {
  userId: string;
  name: string;
  role: string | null;
  permissions: string[];
  revision: string;
  canEdit: boolean;
  canRevoke: boolean;
};

type AccessCandidate = Pick<VenueAccessUser, "userId" | "name">;
type AccessList = {
  venue: { id: string; name: string; organizationId: string };
  delegablePermissions: string[];
  canCreateFunctions: boolean;
  canViewFunctions: boolean;
  users: VenueAccessUser[];
  nextCursor: string | null;
};

const path = (venueId: string) => `/venues/${encodeURIComponent(venueId)}/access-users`;
const memberPath = (venueId: string, userId: string) => `${path(venueId)}/${encodeURIComponent(userId)}`;

export const venueAccessService = {
  async list(venueId: string, search: string, cursor: string | null, signal: AbortSignal) {
    const response = await api.get<AccessList>(path(venueId), { params: { search, cursor }, signal });
    return response.data;
  },
  async candidates(venueId: string, search: string, cursor: string | null, signal: AbortSignal) {
    const response = await api.get<{ users: AccessCandidate[]; nextCursor: string | null }>(
      `${path(venueId)}/candidates`, { params: { search, cursor }, signal },
    );
    return response.data;
  },
  async grant(venueId: string, userId: string, permissions: string[]) {
    await api.post(path(venueId), { userId, permissions });
  },
  async edit(venueId: string, user: VenueAccessUser, permissions: string[]) {
    await api.patch(memberPath(venueId, user.userId), { permissions }, { headers: { "If-Match": user.revision } });
  },
  async revoke(venueId: string, user: VenueAccessUser) {
    await api.delete(memberPath(venueId, user.userId), { headers: { "If-Match": user.revision } });
  },
};
