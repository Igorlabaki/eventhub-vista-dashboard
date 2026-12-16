import { api } from "@/lib/axios";
import {
  NotificationListQuery,
  NotificationListResponse,
  NotificationReadResponse,
} from "@/types/notification";

export const notificationService = {
  getAllNotifications: async (venueId: string, query: NotificationListQuery, signal?: AbortSignal) => {
    const response = await api.get<NotificationListResponse>(`/notification/list/${venueId}`, {
      signal,
      params: {
        page: query.page,
        summary: true,
        q: query.q,
        type: query.type,
        includeSellerApplications: query.includeSellerApplications || undefined,
        isRead: query.isRead === undefined ? undefined : String(query.isRead),
        sellerId: query.sellerId,
        sellers: query.sellers ? true : undefined,
      },
    });
    return response.data;
  },

  markReadByProposal: async (proposalId: string) => {
    const response = await api.patch<NotificationReadResponse>(`/notification/read-by-proposal/${proposalId}`);
    return response.data;
  },

  markAllRead: async (venueId: string, includeSellerApplications = false) => {
    const response = await api.patch<NotificationReadResponse>(`/notification/read-all/${venueId}`, undefined, {
      params: { includeSellerApplications: includeSellerApplications || undefined },
    });
    return response.data;
  },

  markSellerApplicationRead: async (venueId: string, noticeId: string) => {
    await api.patch(`/notification/seller-application/${encodeURIComponent(venueId)}/${encodeURIComponent(noticeId)}/read`);
  },
};
