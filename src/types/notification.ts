export type NotificationType =
  | "VISIT"
  | "EVENT"
  | "OTHER"
  | "BARTER"
  | "PROPOSAL"
  | "OVERNIGHT"
  | "PRODUCTION"
  | "SELLER_APPLICATION";

export type NotificationDateAvailability = "available" | "occupied";

export interface NotificationReferrer {
  name: string;
  sellerId: string;
}

export interface NotificationSellerOption {
  sellerId: string;
  name: string;
}

export interface Notification {
  id: string;
  venueId: string;
  proposalId?: string | null;
  applicationId?: string | null;
  dateEventId?: string | null;
  content: string;
  type: NotificationType;
  createdAt: Date;
  isRead: boolean;
  dateAvailability?: NotificationDateAvailability | null;
  referrer?: NotificationReferrer | null;
}

export interface NotificationListSummaryChange {
  last1Day: number | null;
  last7Days: number | null;
  last30Days: number | null;
}

export interface NotificationListSummary {
  unread: number;
  last1Day: number;
  last7Days: number;
  last30Days: number;
  /** Percentual inteiro contra a janela anterior de mesmo tamanho; `null` sem base. */
  change?: NotificationListSummaryChange;
}

export interface NotificationListPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface NotificationListQuery {
  includeSellerApplications?: boolean;
  q?: string;
  type?: NotificationType;
  isRead?: boolean;
  sellerId?: string;
  sellers?: boolean;
  page: number;
  summary: true;
}

export interface NotificationListResponse {
  success: true;
  message: string;
  data: {
    notificationList: Notification[];
    summary?: NotificationListSummary;
    sellerOptions?: NotificationSellerOption[];
  };
  count: number;
  type: string;
  pagination?: NotificationListPagination;
}

export interface NotificationReadResponse {
  success: true;
  message: string;
  data: { updated: number };
  count: number;
  type: string;
}
