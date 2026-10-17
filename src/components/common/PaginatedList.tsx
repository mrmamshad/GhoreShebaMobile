import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  type ListRenderItem,
} from 'react-native';

import { useTheme } from '@shared/theme';

import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingSpinner } from './LoadingSpinner';

interface Props<T> {
  data: T[];
  renderItem: (item: T, index: number) => React.ReactElement;
  keyExtractor: (item: T) => string;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  error: string | null;
  hasMorePages: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  onRetry: () => void;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export function PaginatedList<T>({
  data,
  renderItem,
  keyExtractor,
  isInitialLoading,
  isRefreshing,
  isLoadingMore,
  error,
  hasMorePages,
  onRefresh,
  onLoadMore,
  onRetry,
  emptyTitle,
  emptyMessage,
  emptyActionLabel,
  onEmptyAction,
}: Props<T>) {
  const { theme } = useTheme();

  // Hooks must run unconditionally on every render — declare them
  // above the loading/error/empty early-returns so the hook order
  // stays stable across renders (Rules of Hooks).
  //
  // Wrap the caller-supplied renderer once so FlatList doesn't see a
  // new function identity on every scroll frame. That would otherwise
  // trigger `FlatList` to invalidate its cell cache and re-render more
  // rows than necessary during fast scrolls.
  const listRenderItem: ListRenderItem<T> = useCallback(
    ({ item, index }) => renderItem(item, index),
    [renderItem],
  );

  if (isInitialLoading) {
    return <LoadingSpinner />;
  }

  if (error && data.length === 0) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        message={emptyMessage}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <FlatList
      data={data}
      renderItem={listRenderItem}
      keyExtractor={keyExtractor}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={onRefresh}
          tintColor={theme.colors.primary}
          colors={[theme.colors.primary]}
        />
      }
      onEndReached={hasMorePages ? onLoadMore : undefined}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        isLoadingMore ? (
          <ActivityIndicator
            style={styles.loader}
            color={theme.colors.primary}
          />
        ) : null
      }
      contentContainerStyle={[
        styles.list,
        { padding: theme.spacing.lg, gap: theme.spacing.md },
      ]}
      initialNumToRender={10}
      windowSize={7}
      removeClippedSubviews
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  list: {},
  loader: { padding: 16 },
});
