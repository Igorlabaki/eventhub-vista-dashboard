import { notificationService } from "@/services/notification.service";
import { NotificationListQuery } from "@/types/notification";
import { useQuery } from "@tanstack/react-query";
import { useUserStore } from "@/store/userStore";

export const useGetNotificationsList = (venueId: string, query: NotificationListQuery, enabled = true) => {
  const userId = useUserStore((state) => state.isAuthenticated ? state.user?.id : undefined);
  return useQuery({
    queryKey: ["notifications", venueId, userId, query],
    queryFn: ({ signal }) => notificationService.getAllNotifications(venueId, query, signal),
    enabled: !!venueId && !!userId && enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
  });
};
