import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useMyRequests } from '@features/customer/hooks';
import type { CustomerServiceRequest } from '@features/customer/api';
import { getApiErrorMessage } from '@shared/api';
import { Card, PaginatedList, Screen, StatusPill } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { CustomerOrdersStackParamList } from '@navigation/types';

const PER_PAGE = 15;

// Format a `YYYY-MM-DD` calendar string as "29 Jul 2026" — day-month-year
// order the user asked for, in a short, unambiguous style that's clear
// to Bangladeshi date readers. Returns the raw input if parsing fails
// so we never render a blank field.
const formatDate = (ymd?: string | null): string => {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(n => Number(n));
  if (!y || !m || !d) return ymd;
  // Build in local time so we don't drift a day for users west of UTC.
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

// Format `HH:mm[:ss]` as 12-hour with AM/PM, matching the Jobs / Schedule
// / TaskDetail screens (e.g. "06:30:00" -> "6:30 AM").
const formatTime = (t?: string | null): string => {
  if (!t) return '';
  const [hStr, mStr = '00'] = t.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return t;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  return `${hour12}:${mm} ${period}`;
};

/** Number of shift providers besides the primary assignee shown by name. */
const extraShiftProviders = (item: CustomerServiceRequest): number => {
  const ids = new Set((item.shifts ?? []).map(sh => sh.user_id));
  if (item.assigned_user) ids.delete(item.assigned_user.id);
  return item.assigned_user ? ids.size : 0;
};

export const MyOrdersScreen: React.FC = () => {
  const { theme } = useTheme();
  const nav =
    useNavigation<NativeStackNavigationProp<CustomerOrdersStackParamList>>();

  const [items, setItems] = useState<CustomerServiceRequest[]>([]);
  const [page, setPage] = useState(1);

  const { data, error, isError, isFetching, isLoading, refetch } =
    useMyRequests({
      page,
      per_page: PER_PAGE,
    });

  useEffect(() => {
    if (!data) return;
    setItems(prev => (page === 1 ? data.data : [...prev, ...data.data]));
  }, [data, page]);

  const errorMessage = useMemo(
    () => (isError ? getApiErrorMessage(error, 'Failed to load orders') : null),
    [error, isError],
  );

  const lastPage = data?.meta?.last_page ?? 1;
  const isInitialLoading = isLoading && page === 1 && items.length === 0;
  const isRefreshing = isFetching && page === 1 && items.length > 0;
  const isLoadingMore = isFetching && page > 1;

  const onRefresh = useCallback(() => {
    setPage(1);
    refetch();
  }, [refetch]);

  const onLoadMore = useCallback(() => {
    if (isFetching || page >= lastPage) return;
    setPage(p => p + 1);
  }, [isFetching, lastPage, page]);

  return (
    <Screen>
      <PaginatedList
        data={items}
        keyExtractor={item => String(item.id)}
        isInitialLoading={isInitialLoading}
        isRefreshing={isRefreshing}
        isLoadingMore={isLoadingMore}
        error={errorMessage}
        hasMorePages={page < lastPage}
        onRefresh={onRefresh}
        onLoadMore={onLoadMore}
        onRetry={() => refetch()}
        emptyTitle="No orders yet"
        emptyMessage="Browse services and book your first package."
        renderItem={item => (
          <Pressable
            accessibilityRole="button"
            onPress={() => nav.navigate('OrderDetail', { requestId: item.id })}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Card>
              <View style={styles.headerRow}>
                <Text
                  style={[styles.name, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {item.service_package?.name ?? 'Service request'}
                </Text>
                <StatusPill status={item.status} colored />
              </View>
              <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
                Start: {formatDate(item.start_date)}
                {item.start_time ? ` • ${formatTime(item.start_time)}` : ''}
              </Text>
              {item.assigned_user ? (
                <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
                  Provider: {item.assigned_user.name}
                  {extraShiftProviders(item) > 0
                    ? ` +${extraShiftProviders(item)}`
                    : ''}
                </Text>
              ) : (
                <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
                  Awaiting provider assignment
                </Text>
              )}
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 12,
  },
  name: { fontSize: 15, fontWeight: '700', flex: 1 },
  meta: { fontSize: 13, marginTop: 4 },
});
