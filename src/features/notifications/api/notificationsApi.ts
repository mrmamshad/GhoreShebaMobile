import { client } from '@api';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string | null;
  batch_id: string | null;
  read_at: string | null;
  created_at: string | null;
}

export interface NotificationsMeta {
  current_page: number;
  last_page: number;
  has_more: boolean;
  total: number;
  unread_count: number;
}

export interface NotificationsPage {
  data: AppNotification[];
  meta: NotificationsMeta;
}

/**
 * In-app notification inbox API.
 *
 * The same endpoints serve the provider and customer apps — the backend
 * resolves the tokenable model from the Sanctum token.
 */
export const notificationsApi = {
  list: async (params: {
    page?: number;
    perPage?: number;
    unreadOnly?: boolean;
  }): Promise<NotificationsPage> => {
    const res = await client.get<{
      success: boolean;
      data: AppNotification[];
      meta: NotificationsMeta;
    }>('/notifications', {
      params: {
        page: params.page ?? 1,
        per_page: params.perPage ?? 20,
        unread: params.unreadOnly ? 1 : undefined,
      },
    });
    return { data: res.data.data ?? [], meta: res.data.meta };
  },

  unreadCount: async (): Promise<number> => {
    const res = await client.get<{
      success: boolean;
      data: { count: number };
    }>('/notifications/unread-count');
    return res.data.data?.count ?? 0;
  },

  markRead: async (id: string): Promise<number> => {
    const res = await client.post<{
      success: boolean;
      data: { unread_count: number };
    }>(`/notifications/${id}/read`);
    return res.data.data?.unread_count ?? 0;
  },

  markAllRead: async (): Promise<void> => {
    await client.post('/notifications/mark-all-as-read');
  },
};
