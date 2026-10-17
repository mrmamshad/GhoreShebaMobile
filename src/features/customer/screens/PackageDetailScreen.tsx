import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { usePackage } from '@features/customer/hooks';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  PriceTag,
  Screen,
  StatusPill,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { CustomerBrowseStackParamList } from '@navigation/types';

type Route = RouteProp<CustomerBrowseStackParamList, 'PackageDetail'>;
type Nav = NativeStackNavigationProp<CustomerBrowseStackParamList>;

export const PackageDetailScreen: React.FC = () => {
  const { theme } = useTheme();
  const route = useRoute<Route>();
  const nav = useNavigation<Nav>();

  const { data, isLoading, isError, error, refetch } = usePackage(
    route.params.packageId,
  );

  if (isLoading) return <LoadingSpinner />;
  if (isError || !data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error, 'Failed to load package')}
        onRetry={refetch}
      />
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: theme.spacing.lg },
        ]}
      >
        <Card>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              {data.package_number ? (
                <Text
                  style={[styles.number, { color: theme.colors.textMuted }]}
                >
                  {data.package_number}
                </Text>
              ) : null}
              <Text style={[styles.name, { color: theme.colors.text }]}>
                {data.name}
              </Text>
            </View>
            <StatusPill status={data.status} />
          </View>

          <View style={styles.priceRow}>
            <PriceTag amount={data.price} size="lg" />
          </View>

          {data.details ? (
            <>
              <Text style={[styles.sectionLabel, { color: theme.colors.textMuted }]}>
                ABOUT
              </Text>
              <Text style={[styles.body, { color: theme.colors.text }]}>
                {data.details}
              </Text>
            </>
          ) : null}
        </Card>

        <View style={{ height: theme.spacing.lg }} />
        <Button
          title="Book this package"
          size="lg"
          onPress={() =>
            nav.navigate('BookPackage', { packageId: data.id })
          }
          disabled={data.status !== 'active'}
        />
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  headerText: { flex: 1 },
  number: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  name: { fontSize: 20, fontWeight: '700' },
  priceRow: { marginBottom: 16 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 6,
  },
  body: { fontSize: 14, lineHeight: 22 },
});
