import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getApiErrorMessage } from '@shared/api';
import { Card, PaginatedList, Screen, SearchBar } from '@shared/components';
import { useDebouncedValue } from '@shared/hooks';
import { useTheme } from '@shared/theme';
import { useHospitalClinics } from '@features/partners/hooks';
import type { HospitalClinic } from '@features/partners/api';

const PER_PAGE = 15;
const SEARCH_DEBOUNCE_MS = 400;

export const HospitalClinicListScreen: React.FC = () => {
  const { theme } = useTheme();
  const [items, setItems] = useState<HospitalClinic[]>([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);

  const { data, error, isError, isFetching, isLoading, refetch } =
    useHospitalClinics({
      search: debouncedSearch,
      page,
      perPage: PER_PAGE,
    });

  useEffect(() => {
    setPage(1);
    setItems([]);
  }, [debouncedSearch]);

  useEffect(() => {
    if (!data) {
      return;
    }

    setItems(prev => (page === 1 ? data.data : [...prev, ...data.data]));
  }, [data, page]);

  const errorMessage = useMemo(
    () =>
      isError
        ? getApiErrorMessage(error, 'Failed to load service partners')
        : null,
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
    if (isFetching || page >= lastPage) {
      return;
    }

    setPage(currentPage => currentPage + 1);
  }, [isFetching, lastPage, page]);

  const onRetry = useCallback(() => {
    refetch();
  }, [refetch]);

  return (
    <Screen>
      <View
        style={[
          styles.searchWrap,
          { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg },
        ]}
      >
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search partners by name"
        />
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
        onRetry={onRetry}
        emptyTitle="No service partners yet"
        emptyMessage="Try adjusting your search or pull to refresh."
        renderItem={item => (
          <Card style={styles.card}>
            <View style={styles.headerRow}>
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: theme.colors.primarySoft,
                    borderRadius: theme.radius.md,
                  },
                ]}
              >
                <Text
                  style={[styles.avatarText, { color: theme.colors.primary }]}
                >
                  {item.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.headerText}>
                <Text
                  style={[styles.name, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                {item.contact_person_name ? (
                  <Text
                    style={[styles.subtitle, { color: theme.colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {item.contact_person_name}
                  </Text>
                ) : null}
              </View>
            </View>
            <View
              style={[
                styles.metaRow,
                { borderTopColor: theme.colors.border },
              ]}
            >
              <MetaCell
                label="Contact"
                value={item.contact_person_mobile || '—'}
              />
              <MetaCell label="Clinic" value={item.clinic_mobile || '—'} />
            </View>
          </Card>
        )}
      />
    </Screen>
  );
};

interface MetaCellProps {
  label: string;
  value: string;
}

const MetaCell: React.FC<MetaCellProps> = ({ label, value }) => {
  const { theme } = useTheme();

  return (
    <View style={styles.metaCell}>
      <Text style={[styles.metaLabel, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text
        style={[styles.metaValue, { color: theme.colors.text }]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  searchWrap: {},
  card: { gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '700' },
  headerText: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  subtitle: { fontSize: 12, marginTop: 2 },
  metaRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    gap: 16,
  },
  metaCell: { flex: 1 },
  metaLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  metaValue: { fontSize: 13 },
});
