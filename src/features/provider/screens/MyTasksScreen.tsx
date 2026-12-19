import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import {
  useAcceptTask,
  useMyTasks,
  useRejectTask,
} from '@features/provider/hooks';
import type { ProviderServiceRequest } from '@features/provider/api';
import type { ServiceRequestStatus } from '@features/customer/api';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  PaginatedList,
  MyShiftText,
  Screen,
  StatusPill,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderTasksStackParamList } from '@navigation/types';

const PER_PAGE = 15;

const STATUS_TABS: {
  label: string;
  value: ServiceRequestStatus | 'all';
}[] = [
  { label: 'Active', value: 'active' },
  { label: 'Pending', value: 'pending' },
  { label: 'Completed', value: 'completed' },
  { label: 'All', value: 'all' },
];

export const MyTasksScreen: React.FC = () => {
  const { theme } = useTheme();
  const nav =
    useNavigation<NativeStackNavigationProp<ProviderTasksStackParamList>>();

  const [status, setStatus] = useState<ServiceRequestStatus | 'all'>('active');
  const [items, setItems] = useState<ProviderServiceRequest[]>([]);
  const [page, setPage] = useState(1);

  const { data, error, isError, isFetching, isLoading, refetch } = useMyTasks({
    status,
    page,
    per_page: PER_PAGE,
  });

  useEffect(() => {
    setPage(1);
    setItems([]);
  }, [status]);

  useEffect(() => {
    if (!data) return;
    setItems(prev => (page === 1 ? data.data : [...prev, ...data.data]));
  }, [data, page]);

  const errorMessage = useMemo(
    () => (isError ? getApiErrorMessage(error, 'Failed to load tasks') : null),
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
      <View
        style={[
          styles.tabs,
          {
            paddingHorizontal: theme.spacing.lg,
            paddingTop: theme.spacing.lg,
          },
        ]}
      >
        {STATUS_TABS.map(tab => {
          const active = tab.value === status;
          return (
            <Pressable
              key={tab.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setStatus(tab.value)}
              style={[
                styles.tab,
                {
                  backgroundColor: active
                    ? theme.colors.primary
                    : theme.colors.surfaceMuted,
                  borderRadius: theme.radius.pill,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color: active
                      ? theme.colors.textOnBrand
                      : theme.colors.textMuted,
                  },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
        emptyTitle="No tasks here"
        emptyMessage="Pull to refresh or check another tab."
        renderItem={item => (
          <TaskRow
            item={item}
            onOpen={() => nav.navigate('TaskDetail', { requestId: item.id })}
          />
        )}
      />
    </Screen>
  );
};

/**
 * A single row in the tasks list. Extracted so each row can own its
 * own accept/reject mutation state (loading spinners on the correct
 * card only). For non-pending-response rows the row is a simple
 * pressable card that opens the detail screen. For pending-response
 * rows we surface inline Accept / Reject buttons right in the list so
 * the provider doesn't have to open Task Detail just to respond — a
 * key UX ask from the field team.
 */
interface TaskRowProps {
  item: ProviderServiceRequest;
  onOpen: () => void;
}

const TaskRow: React.FC<TaskRowProps> = ({ item, onOpen }) => {
  const { theme } = useTheme();
  const acceptMutation = useAcceptTask();
  const rejectMutation = useRejectTask();

  // Treat both direct pending assignments and broadcast_pool
  // (first-accept-wins) jobs the same in the UI — both need an
  // Accept/Reject decision from the provider before work can start.
  const needsResponse =
    item.is_primary_assignee !== false &&
    (item.assignment_status === 'pending_response' ||
      item.assignment_status === 'broadcast_pool');

  const submitReject = (reason?: string) => {
    rejectMutation.mutate(
      { id: item.id, reason },
      {
        onError: err =>
          Alert.alert(
            'Could not reject',
            getApiErrorMessage(err, 'Try again.'),
          ),
      },
    );
  };

  const handleAccept = () => {
    acceptMutation.mutate(item.id, {
      onError: err =>
        Alert.alert(
          'Could not accept',
          getApiErrorMessage(err, 'Try again.'),
        ),
    });
  };

  const handleReject = () => {
    // Two-step confirmation so a stray tap doesn't send the job back
    // to the admin queue. Reason is optional on both platforms.
    Alert.alert(
      'Reject this assignment?',
      'The admin will need to reassign this job to someone else.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: () => {
            if (Platform.OS === 'ios' && Alert.prompt) {
              Alert.prompt(
                'Reason (optional)',
                'Let the admin know why you can\u2019t take this job.',
                [
                  { text: 'Skip', style: 'cancel', onPress: () => submitReject() },
                  {
                    text: 'Submit',
                    onPress: (reason?: string) =>
                      submitReject((reason ?? '').trim() || undefined),
                  },
                ],
                'plain-text',
              );
            } else {
              submitReject();
            }
          },
        },
      ],
    );
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card>
        <View style={styles.headerRow}>
          <Text
            style={[styles.name, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {item.service_package?.name ?? 'Service task'}
          </Text>
          <StatusPill status={item.status} />
        </View>

        {needsResponse ? (
          <View style={[styles.awaitingChip, { backgroundColor: '#FEF3C7' }]}>
            <Text style={[styles.awaitingChipText, { color: '#92400E' }]}>
              New assignment · needs your response
            </Text>
          </View>
        ) : null}

        <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
          Customer: {item.customer?.name ?? '—'}
        </Text>
        <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
          Start: {item.start_date}
          {item.start_time ? ` • ${item.start_time}` : ''}
        </Text>
        <MyShiftText
          shifts={item.my_shifts}
          style={[styles.meta, { color: theme.colors.primary }]}
        />

        {/* Inline Accept / Reject shown only when the assignment is
            awaiting a response. Once accepted, this whole block is
            hidden so the row goes back to being a passive summary. */}
        {needsResponse ? (
          <View style={styles.actionRow}>
            <View style={styles.actionCol}>
              <Button
                title="Accept"
                onPress={handleAccept}
                loading={acceptMutation.isPending}
                disabled={rejectMutation.isPending}
              />
            </View>
            <View style={styles.actionCol}>
              <Button
                title="Reject"
                variant="outline"
                onPress={handleReject}
                loading={rejectMutation.isPending}
                disabled={acceptMutation.isPending}
              />
            </View>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  tab: { paddingHorizontal: 14, paddingVertical: 7 },
  tabText: { fontSize: 12, fontWeight: '700' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  name: { fontSize: 15, fontWeight: '700', flex: 1 },
  meta: { fontSize: 13, marginTop: 4 },
  awaitingChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  awaitingChipText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  actionCol: { flex: 1 },
});
