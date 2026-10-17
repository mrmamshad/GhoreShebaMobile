import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useMyTasks } from '@features/provider/hooks';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Screen,
  StatusPill,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderScheduleStackParamList } from '@navigation/types';
import type { ProviderServiceRequest } from '@features/provider/api';

type Nav = NativeStackNavigationProp<
  ProviderScheduleStackParamList,
  'ProviderRecord'
>;

const isActiveJob = (t: ProviderServiceRequest) =>
  t.assignment_status === 'accepted' ||
  t.status === 'active' ||
  t.status === 'assigned';

/**
 * Provider's list of assigned jobs — tap one to open its attendance
 * calendar and tick the days service was delivered.
 */
export const ProviderRecordScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const { data, isLoading, isError, refetch } = useMyTasks({ status: 'all' });

  const jobs = (data?.data ?? []).filter(isActiveJob);

  if (isLoading)
    return (
      <Screen>
        <LoadingSpinner />
      </Screen>
    );
  if (isError)
    return (
      <Screen>
        <ErrorState message="লোড করা যায়নি" onRetry={() => refetch()} />
      </Screen>
    );

  return (
    <Screen>
      <FlatList
        data={jobs}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={[styles.title, { color: theme.colors.text }]}>
            সার্ভিস রেকর্ড
          </Text>
        }
        ListEmptyComponent={<EmptyState message="কোনো সক্রিয় কাজ নেই" />}
        renderItem={({ item }) => (
          <PressableCard
            item={item}
            onPress={() =>
              navigation.navigate('ProviderRecordDetail', {
                requestId: item.id,
              })
            }
          />
        )}
      />
    </Screen>
  );
};

const PressableCard: React.FC<{
  item: ProviderServiceRequest;
  onPress: () => void;
}> = ({ item, onPress }) => {
  const { theme } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card style={styles.card}>
        <View style={styles.cardRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
              {item.customer?.name ?? 'Customer'}
            </Text>
            <Text style={[styles.cardSub, { color: theme.colors.textMuted }]}>
              {item.service_package?.name ?? 'Package'}
            </Text>
          </View>
          <StatusPill status={item.status} colored />
        </View>
      </Card>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  list: { padding: 16 },
  title: { fontSize: 20, fontWeight: '800', marginBottom: 12 },
  card: { marginBottom: 10 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  cardSub: { fontSize: 13, marginTop: 2 },
});
