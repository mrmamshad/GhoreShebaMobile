import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useMyTasks } from '@features/provider/hooks';
import type { ProviderServiceRequest } from '@features/provider/api';
import type { ServiceRequestStatus } from '@features/customer/api';
import { getApiErrorMessage } from '@shared/api';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  MyShiftText,
  Screen,
  StatusPill,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderJobsStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<ProviderJobsStackParamList, 'Jobs'>;

type Filter = 'assigned' | 'active' | 'completed';

const FILTER_TO_STATUS: Record<Filter, ServiceRequestStatus | 'all'> = {
  assigned: 'assigned',
  active: 'active',
  completed: 'completed',
};

const FILTERS: ReadonlyArray<{ label: string; value: Filter }> = [
  { label: 'Assigned', value: 'assigned' },
  { label: 'Active', value: 'active' },
  { label: 'Completed', value: 'completed' },
];

const formatDate = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

// Format a "HH:mm" / "HH:mm:ss" string as 12-hour time with AM/PM,
// e.g. "06:30" -> "6:30 AM", "18:00" -> "6:00 PM". Matches the format
// used on TaskDetailScreen so times look consistent across the app.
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

interface JobCardProps {
  job: ProviderServiceRequest;
  onPress: () => void;
}

const JobCard: React.FC<JobCardProps> = ({ job, onPress }) => {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Card style={styles.jobCard}>
        <View style={styles.jobHeader}>
          <Text
            style={[styles.jobTitle, { color: theme.colors.text }]}
            numberOfLines={2}
          >
            {job.service_package?.name ?? 'Service'}
          </Text>
          <StatusPill status={job.status} colored />
        </View>
        <Text style={[styles.jobPatient, { color: theme.colors.textMuted }]}>
          {job.customer?.name ?? 'Patient'}
        </Text>
        {job.customer?.address ? (
          <Text
            style={[styles.jobAddress, { color: theme.colors.textMuted }]}
            numberOfLines={1}
          >
            📍 {job.customer.address}
          </Text>
        ) : null}
        <View style={styles.jobMetaRow}>
          <Text style={[styles.jobMeta, { color: theme.colors.textMuted }]}>
            {formatDate(job.start_date)}
            {job.start_time ? ` · ${formatTime(job.start_time)}` : ''}
          </Text>
          <Text style={[styles.jobId, { color: theme.colors.textMuted }]}>
            #{job.id}
          </Text>
        </View>
        <MyShiftText
          shifts={job.my_shifts}
          style={[styles.jobMeta, { color: theme.colors.primary }]}
        />
      </Card>
    </Pressable>
  );
};

export const JobsScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();
  const [filter, setFilter] = useState<Filter>('assigned');

  const status = FILTER_TO_STATUS[filter];
  const { data, isLoading, isError, error, refetch, isRefetching } = useMyTasks(
    {
      status,
    },
  );

  const rows = useMemo(() => data?.data ?? [], [data?.data]);

  return (
    <Screen>
      <View style={[styles.header, { padding: theme.spacing.lg }]}>
        <View
          style={[
            styles.segment,
            {
              borderColor: theme.colors.border,
              borderRadius: theme.radius.pill,
            },
          ]}
        >
          {FILTERS.map(f => {
            const active = filter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setFilter(f.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.segmentBtn,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : 'transparent',
                    borderRadius: theme.radius.pill,
                    opacity: pressed && !active ? 0.6 : 1,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active
                      ? theme.colors.textOnBrand
                      : theme.colors.text,
                    fontSize: 13,
                    fontWeight: '600',
                  }}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isError ? (
        <ErrorState
          message={getApiErrorMessage(error) ?? "Couldn't load jobs."}
          onRetry={refetch}
        />
      ) : isLoading && rows.length === 0 ? (
        <LoadingSpinner />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={item => String(item.id)}
          renderItem={({ item }) => (
            <JobCard
              job={item}
              onPress={() =>
                navigation.navigate('TaskDetail', { requestId: item.id })
              }
            />
          )}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          contentContainerStyle={{ padding: theme.spacing.lg, gap: 8 }}
          initialNumToRender={10}
          windowSize={7}
          removeClippedSubviews
          ListEmptyComponent={
            <EmptyState
              title={`No ${filter} jobs`}
              message={
                filter === 'assigned'
                  ? 'No assigned jobs waiting. Great time to take a break.'
                  : filter === 'active'
                  ? "You're not actively working on any job right now."
                  : 'Completed jobs will appear here.'
              }
            />
          }
        />
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingBottom: 8,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderWidth: 1,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jobCard: {
    gap: 4,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 4,
  },
  jobTitle: { flex: 1, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  jobPatient: { fontSize: 13 },
  jobAddress: { fontSize: 12, marginTop: 4 },
  jobMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  jobMeta: { fontSize: 12, fontWeight: '500' },
  jobId: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6 },
});
