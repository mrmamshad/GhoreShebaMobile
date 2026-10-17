import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { usePackages } from '@features/customer/hooks';
import type { ServicePackage } from '@features/customer/api';
import { getApiErrorMessage } from '@shared/api';
import {
  Card,
  PaginatedList,
  PriceTag,
  Screen,
  SearchBar,
} from '@shared/components';
import { useDebouncedValue } from '@shared/hooks';
import { useTheme } from '@shared/theme';
import type { CustomerBrowseStackParamList } from '@navigation/types';

const PER_PAGE = 15;
const SEARCH_DEBOUNCE_MS = 400;

export const BrowsePackagesScreen: React.FC = () => {
  const { theme } = useTheme();
  const nav =
    useNavigation<NativeStackNavigationProp<CustomerBrowseStackParamList>>();
  const route =
    useRoute<RouteProp<CustomerBrowseStackParamList, 'BrowsePackages'>>();
  const category = route.params?.category;

  const [items, setItems] = useState<ServicePackage[]>([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);

  // Category-scoped screens (e.g. Health Care Service from the dashboard)
  // get a matching header title; the plain Browse tab keeps "Services".
  useEffect(() => {
    const isCategoryScreen =
      category === 'health_care_service' || category === 'other_service';
    nav.setOptions({
      title:
        category === 'health_care_service'
          ? 'Health Care Service'
          : category === 'other_service'
          ? 'Other Service'
          : 'Services',
      // Category screens tint their title with the SOS button's background
      // colour; the plain Browse tab keeps the default header colour.
      ...(isCategoryScreen
        ? { headerTitleStyle: { color: theme.colors.danger, fontWeight: '600' } }
        : {}),
    });
  }, [nav, category, theme.colors.danger]);

  const { data, error, isError, isFetching, isLoading, refetch } = usePackages({
    search: debouncedSearch || undefined,
    page,
    per_page: PER_PAGE,
    category,
  });

  useEffect(() => {
    setPage(1);
    setItems([]);
  }, [debouncedSearch, category]);

  useEffect(() => {
    if (!data) return;
    setItems(prev => (page === 1 ? data.data : [...prev, ...data.data]));
  }, [data, page]);

  const errorMessage = useMemo(
    () =>
      isError
        ? getApiErrorMessage(error, 'Failed to load service packages')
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
    if (isFetching || page >= lastPage) return;
    setPage(p => p + 1);
  }, [isFetching, lastPage, page]);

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
          placeholder="Search packages"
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
        onRetry={() => refetch()}
        emptyTitle={
          category ? 'No packages in this category' : 'No packages available'
        }
        emptyMessage="Please check back soon."
        renderItem={item => (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              nav.navigate('PackageDetail', { packageId: item.id })
            }
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Card>
              {item.package_number ? (
                <Text
                  style={[styles.number, { color: theme.colors.textMuted }]}
                >
                  {item.package_number}
                </Text>
              ) : null}
              <Text
                style={[styles.name, { color: theme.colors.text }]}
                numberOfLines={2}
              >
                {item.name}
              </Text>
              {item.details ? (
                <Text
                  style={[styles.details, { color: theme.colors.textMuted }]}
                  numberOfLines={2}
                >
                  {item.details}
                </Text>
              ) : null}
              <View style={styles.footer}>
                <PriceTag amount={item.price} />
                <Text style={[styles.action, { color: theme.colors.primary }]}>
                  View →
                </Text>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  searchWrap: {},
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  number: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  name: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  details: { fontSize: 13, lineHeight: 18, marginBottom: 12 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  action: { fontSize: 13, fontWeight: '700' },
});
