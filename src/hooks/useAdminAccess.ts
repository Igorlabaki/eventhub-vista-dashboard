import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/lib/axios";
import { useUserStore } from "@/store/userStore";

export function useAdminAccess() {
  const userId = useUserStore((state) => state.isAuthenticated ? state.user?.id : undefined);

  const access = useQuery({
    queryKey: ["platform-admin", userId, "access"],
    enabled: Boolean(userId),
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        await api.get("/admin/access", { signal });
        return true;
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 403) return false;
        throw error;
      }
    },
  });

  return { userId, access };
}
