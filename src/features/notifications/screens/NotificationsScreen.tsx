import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { Screen } from '@shared/components';
import { useTheme } from '@shared/theme';

import type { AppNotification } from '../api/notificationsApi';
import {
  flatten,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '../hooks/useNotifications';

const formatTime = (iso: string | null, isBn: boolean): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);

  if (minutes < 1) return isBn ? 'এখন' : 'Just now';
  if (minutes < 60) return isBn ? `${minutes} মিনিট আগে` : `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return isBn ? `${hours} ঘন্টা আগে` : `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return isBn ? `${days} দিন আগে` : `${days}d ago`;

  return date.toLocaleDateString(isBn ? 'bn-BD' : undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Notification Centre — lists every in-app notification (admin broadcasts
 * and system notifications), newest first. Tapping a row marks it read;
 * broadcasts have no detail screen by design.
 */
export const NotificationsScreen: React.FC = () => {
  const { theme } = useTheme();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useNotifications();

  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const items = useMemo(() => flatten(data?.pages), [data]);

  const onPressItem = useCallback(
    (item: AppNotification) => {
      if (!item.read_at) {
        markRead.mutate(item.id);
      }
    },
    [markRead],
  );

  const renderItem = useCallback(
    ({ item }: { item: AppNotification }) => {
      const unread = !item.read_at;
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => onPressItem(item)}
          style={({ pressed }) => [
            styles.row,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.dot,
              {
                backgroundColor: unread
                  ? theme.colors.primary
                  : theme.colors.border,
              },
            ]}
          />
          <View style={styles.rowBody}>
            <Text
              style={[
                styles.title,
                {
                  color: theme.colors.text,
                  fontWeight: unread ? '700' : '600',
                },
              ]}
              numberOfLines={2}
            >
              {item.title}
            </Text>
            {item.message ? (
              <Text
                style={[styles.message, { color: theme.colors.textMuted }]}
                numberOfLines={4}
              >
                {item.message}
              </Text>
            ) : null}
            <Text style={[styles.time, { color: theme.colors.textMuted }]}>
              {formatTime(item.created_at, isBn)}
            </Text>
          </View>
        </Pressable>
      );
    },
    [isBn, onPressItem, theme.colors],
  );

  return (
    <Screen>
      {unreadCount > 0 ? (
        <View
          style={[
            styles.topBar,
            { borderBottomColor: theme.colors.border },
          ]}
        >
          <Text style={[styles.unreadLabel, { color: theme.colors.textMuted }]}>
            {isBn ? `${unreadCount}টি অপঠিত` : `${unreadCount} unread`}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            hitSlop={8}
          >
            <Text style={[styles.markAll, { color: theme.colors.primary }]}>
              {isBn ? 'সব পড়া হয়েছে' : 'Mark all read'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.list,
            items.length === 0 && styles.listEmpty,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={theme.colors.primary}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
                {isBn ? 'কোনো নোটিফিকেশন নেই' : 'No notifications yet'}
              </Text>
              <Text
                style={[styles.emptyText, { color: theme.colors.textMuted }]}
              >
                {isBn
                  ? 'নতুন ঘোষণা বা আপডেট এখানে দেখা যাবে।'
                  : 'Announcements and updates will appear here.'}
              </Text>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator
                style={styles.footer}
                color={theme.colors.primary}
              />
            ) : null
          }
        />
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  unreadLabel: { fontSize: 13, fontWeight: '600' },
  markAll: { fontSize: 13, fontWeight: '700' },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  listEmpty: { flexGrow: 1, justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 10,
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  rowBody: { flex: 1, gap: 3 },
  title: { fontSize: 15, lineHeight: 20 },
  message: { fontSize: 13, lineHeight: 19 },
  time: { fontSize: 11, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingHorizontal: 32, gap: 6 },
  emptyIcon: { fontSize: 34, marginBottom: 4 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  footer: { marginVertical: 16 },
});
