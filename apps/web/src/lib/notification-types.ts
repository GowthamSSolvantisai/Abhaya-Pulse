export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsListResponse {
  data: NotificationRow[];
  meta: { total: number; page: number; limit: number };
}
