import { UserOrganization } from "./userOrganization";
import { Venue } from "./venue";
import type { TeamChoice } from "@/services/venue-access.service";

export type UserVenuePermission = {
  id: string;
  userOrganizationId: string;
  permissions: string;
  venueId?: string | null;
  role: string;
  // Relacionamentos (ajuste os tipos conforme seus models)
  userOrganization: UserOrganization; 
  venue?: Venue;    
};

export interface CreateUserVenuePermissionDTO {
  team?: TeamChoice;
  organizationId: string;
  userId: string;
  userOrganizationId: string;
  permissions: string[];
  venueId: string;
}
export interface GetUserVenuePermissionDTO {
  organizationId: string;
  venueId: string;
  userId: string;
}

export interface UpdateUserVenuePermissionDTO {
  userVenuePermissionId: string;
  permissions?: string[];
  venueId?: string;
  role?: string;
}

export interface UserVenuePermissionByIdResponse {
  success: true,
  message: string,
  data: UserVenuePermission,
  count: number,
  type: string
}

export interface UserVenuePermissionListResponse {
  success: true,
  message: string,
  data: {
    userVenuePermissionList: UserVenuePermission[]
  },
  count: number,
  type: string
}

export interface UserVenuePermissionCreateResponse {
  success: true,
  message: string,
  data: UserVenuePermission,
  count: number,
  type: string
}

export interface UserVenuePermissionDeleteResponse {
  success: true,
  message: string,
  data: UserVenuePermission,
  count: number,
  type: string
}

export interface UserVenuePermissionUpdateResponse {
  success: true,
  message: string,
  data: UserVenuePermission,
  count: number,
  type: string
}
