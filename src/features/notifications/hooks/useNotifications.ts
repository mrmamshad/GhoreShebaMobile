import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notificationsApi, type AppNotification } from '../api/notificationsApi';

export const notificationQueryKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationQueryKeys.all, 'list'] as const,
  unread: () => [...notificationQueryKeys.all, 'unread'] as const,
};

export const NOTIFICATIONS_PAGE_SIZE = 20;

/** Paginated inbox list (newest first). */
export const useNotifications = () =>
  useInfiniteQuery({
    queryKey: notificationQueryKeys.list(),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      notificationsApi.list({
        page: pageParam,
        perPage: NOTIFICATIONS_PAGE_SIZE,
      }),
    getNextPageParam: last =>
      last.meta?.has_more ? last.meta.current_page + 1 : undefined,
  });

/** Unread badge count — polled lightly so the bell stays accurate. */
export const useUnreadNotificationCount = (enabled = true) =>
  useQuery({
    queryKey: notificationQueryKeys.unread(),
    queryFn: notificationsApi.unreadCount,
    enabled,
    // Always re-check on mount so the bell badge / "Mark all read" bar
    // reflect notifications that arrived while the app was backgrounded.
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: 60_000,
  });

const flatten = (pages: { data: AppNotification[] }[] | undefined) =>
  pages?.flatMap(page => page.data) ?? [];

/** Mark a single notification read, keeping the list + badge in sync. */
export const useMarkNotificationRead = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationQueryKeys.list() });
      qc.invalidateQueries({ queryKey: notificationQueryKeys.unread() });
    },
  });
};

export const useMarkAllNotificationsRead = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationQueryKeys.list() });
      qc.invalidateQueries({ queryKey: notificationQueryKeys.unread() });
    },
  });
};

export { flatten };
