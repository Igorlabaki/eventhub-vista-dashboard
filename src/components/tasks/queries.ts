import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import { useUserVenuePermissionStore } from "@/store/userVenuePermissionStore";
import type { Board } from "./model";
export const url = (id: string) => "/venues/" + id + "/tasks";
export function useScope(id: string) {
  const p = useUserVenuePermissionStore((s) => s.currentUserVenuePermission);
  const enabled =
    !!id &&
    p?.venueId === id &&
    !!(
      p.permissions?.includes("VIEW_VENUE_TASKS") ||
      p.permissions?.includes("EDIT_VENUE_TASKS")
    );
  return {
    enabled,
    key: ["tasks", id, p?.userOrganizationId, p?.permissions] as const,
  };
}
export function useBoard(id: string) {
  const scope = useScope(id);
  return useQuery({
    queryKey: [...scope.key, "board"],
    enabled: scope.enabled,
    queryFn: async () => (await api.get<Board>(url(id))).data,
    refetchInterval: 60000,
    retry: 1,
  });
}
type Summary = { open: number; overdue: number; due: {id:string;title:string;due:string}[] };
export function useTaskSummary(id: string) {
  const scope = useScope(id);
  return useQuery({
    queryKey: [...scope.key, "summary"],
    enabled: scope.enabled,
    queryFn: async () =>
      (await api.get<Summary>(url(id) + "/summary")).data,
    refetchInterval: 60000,
    retry: false,
  }).data;
}
