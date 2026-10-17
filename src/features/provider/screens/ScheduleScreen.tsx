import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useSchedule } from '@features/provider/hooks';
import type { ProviderServiceRequest } from '@features/provider/api';
import { getApiErrorMessage } from '@shared/api';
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

type Nav = NativeStackNavigationProp<
  ProviderScheduleStackParamList,
  'Schedule'
>;

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (d: Date) => {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const formatIsoDate = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const buildWeekDays = (anchor: Date): Date[] => {
  const start = startOfDay(anchor);
  return Array.from(
    { length: 7 },
    (_, i) => new Date(start.getTime() + i * DAY_MS),
  );
};

// Format "HH:mm" / "HH:mm:ss" as 12-hour with AM/PM to stay consistent
// with the Jobs & Task Detail screens (which now render "6:30 AM" rather
// than the ambiguous 24-hour "06:30").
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

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

interface DayStripProps {
  days: Date[];
  activeDay: Date;
  today: Date;
  jobsByDay: Map<string, ProviderServiceRequest[]>;
  onSelect: (d: Date) => void;
}

const DayStrip: React.FC<DayStripProps> = ({
  days,
  activeDay,
  today,
  jobsByDay,
  onSelect,
}) => {
  const { theme } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.stripContent}
    >
      {days.map(day => {
        const active = isSameDay(day, activeDay);
        const isToday = isSameDay(day, today);
        const count = jobsByDay.get(formatIsoDate(day))?.length ?? 0;
        return (
          <Pressable
            key={day.toISOString()}
            onPress={() => onSelect(day)}
            accessibilityRole="button"
            accessibilityLabel={day.toDateString()}
            style={({ pressed }) => [
              styles.dayCell,
              {
                backgroundColor: active
                  ? theme.colors.primary
                  : theme.colors.surface,
                borderColor: active
                  ? theme.colors.primary
                  : theme.colors.border,
                borderRadius: theme.radius.md,
                opacity: pressed && !active ? 0.7 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.dayLabel,
                {
                  color: active
                    ? theme.colors.textOnBrand
                    : theme.colors.textMuted,
                },
              ]}
            >
              {day
                .toLocaleDateString(undefined, { weekday: 'short' })
                .toUpperCase()}
            </Text>
            <Text
              style={[
                styles.dayNum,
                {
                  color: active ? theme.colors.textOnBrand : theme.colors.text,
                },
              ]}
            >
              {day.getDate()}
            </Text>
            <View
              style={[
                styles.dayIndicator,
                {
                  backgroundColor:
                    count > 0
                      ? active
                        ? theme.colors.textOnBrand
                        : theme.colors.primary
                      : 'transparent',
                },
              ]}
            />
            {isToday && !active ? (
              <Text style={[styles.dayToday, { color: theme.colors.primary }]}>
                TODAY
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

export const ScheduleScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<Nav>();

  const today = useMemo(() => startOfDay(new Date()), []);
  const [weekAnchor, setWeekAnchor] = useState<Date>(today);
  const [activeDay, setActiveDay] = useState<Date>(today);

  const { data, isLoading, isError, error, refetch, isRefetching } =
    useSchedule(formatIsoDate(weekAnchor));

  const days = useMemo(() => buildWeekDays(weekAnchor), [weekAnchor]);

  /**
   * Fan a multi-day job out to every calendar day it covers so a booking
   * that runs Jul 22 → Jul 30 shows up on Jul 25 as well as on Jul 22.
   *
   * We iterate day-by-day (inclusive on both ends) instead of caching by
   * `start_date` alone. Jobs with no end_date fall back to a single-day
   * entry keyed by start_date to preserve the previous behavior for
   * one-off visits.
   */
  const jobsByDay = useMemo(() => {
    const map = new Map<string, ProviderServiceRequest[]>();
    const push = (key: string, job: ProviderServiceRequest) => {
      const arr = map.get(key) ?? [];
      // Guard against the same job landing on the same day twice — e.g.
      // when start_date === end_date.
      if (!arr.find(j => j.id === job.id)) {
        arr.push(job);
        map.set(key, arr);
      }
    };

    (data?.jobs ?? []).forEach(job => {
      const startIso = job.start_date ?? '';
      if (!startIso) return;

      const endIso = job.end_date ?? startIso;
      // Parse as UTC midnight so the loop counter isn't dragged around by
      // the device's local timezone offset near DST boundaries.
      const start = new Date(`${startIso}T00:00:00Z`);
      const end = new Date(`${endIso}T00:00:00Z`);

      if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        end < start
      ) {
        // Malformed dates → treat as single-day at start.
        push(startIso, job);
        return;
      }

      // Hard cap to defend against pathological end_date values (e.g. an
      // open-ended job saved with year 9999).
      const MAX_SPAN_DAYS = 366;
      for (
        let i = 0, cursor = start.getTime();
        i <= MAX_SPAN_DAYS;
        i += 1, cursor += DAY_MS
      ) {
        const day = new Date(cursor);
        const key = `${day.getUTCFullYear()}-${String(
          day.getUTCMonth() + 1,
        ).padStart(2, '0')}-${String(day.getUTCDate()).padStart(2, '0')}`;
        push(key, job);
        if (cursor >= end.getTime()) break;
      }
    });

    // Sort each day by start_time so the visible list stays chronological.
    map.forEach(list =>
      list.sort((a, b) =>
        (a.start_time ?? '').localeCompare(b.start_time ?? ''),
      ),
    );
    return map;
  }, [data?.jobs]);

  const activeJobs = jobsByDay.get(formatIsoDate(activeDay)) ?? [];

  const shiftWeek = (deltaDays: number) => {
    const next = new Date(weekAnchor.getTime() + deltaDays * DAY_MS);
    setWeekAnchor(next);
    setActiveDay(next);
  };

  if (isLoading && !data) return <LoadingSpinner />;

  return (
    <Screen>
      <View style={[styles.header, { padding: theme.spacing.lg, gap: 12 }]}>
        <View style={styles.weekRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            onPress={() => shiftWeek(-7)}
            hitSlop={12}
          >
            <Text style={[styles.weekBtn, { color: theme.colors.primary }]}>
              ‹ Prev
            </Text>
          </Pressable>
          <Text style={[styles.weekTitle, { color: theme.colors.text }]}>
            {weekAnchor.toLocaleDateString(undefined, {
              month: 'long',
              year: 'numeric',
            })}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next week"
            onPress={() => shiftWeek(7)}
            hitSlop={12}
          >
            <Text style={[styles.weekBtn, { color: theme.colors.primary }]}>
              Next ›
            </Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Service Record"
          onPress={() => navigation.navigate('ProviderRecord')}
          style={[
            styles.recordBtn,
            { backgroundColor: theme.colors.primarySoft },
          ]}
        >
          <Text style={[styles.weekBtn, { color: theme.colors.primary }]}>
            Service Record
          </Text>
        </Pressable>
        <DayStrip
          days={days}
          activeDay={activeDay}
          today={today}
          jobsByDay={jobsByDay}
          onSelect={setActiveDay}
        />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.lg, gap: 8 }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
        }
      >
        {isError ? (
          <ErrorState
            message={getApiErrorMessage(error) ?? 'Could not load schedule.'}
            onRetry={refetch}
          />
        ) : activeJobs.length === 0 ? (
          <EmptyState
            title="No jobs on this day"
            message="Pick another day above, or check back later."
          />
        ) : (
          activeJobs.map(job => (
            <Pressable
              key={job.id}
              onPress={() =>
                navigation.navigate('TaskDetail', { requestId: job.id })
              }
              accessibilityRole="button"
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Card>
                <View style={styles.jobHeader}>
                  <Text
                    style={[styles.jobTitle, { color: theme.colors.text }]}
                    numberOfLines={2}
                  >
                    {job.service_package?.name ?? 'Service'}
                  </Text>
                  <StatusPill status={job.status} colored />
                </View>
                <Text
                  style={[styles.jobMeta, { color: theme.colors.textMuted }]}
                >
                  {job.customer?.name ?? 'Patient'} ·{' '}
                  {formatTime(job.start_time)}
                </Text>
                {job.customer?.address ? (
                  <Text
                    style={[styles.jobMeta, { color: theme.colors.textMuted }]}
                    numberOfLines={1}
                  >
                    📍 {job.customer.address}
                  </Text>
                ) : null}
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  weekBtn: { fontSize: 13, fontWeight: '600' },
  recordBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  weekTitle: { fontSize: 14, fontWeight: '700', letterSpacing: -0.2 },
  stripContent: { gap: 8, paddingVertical: 4 },
  dayCell: {
    width: 52,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  dayNum: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  dayIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  dayToday: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 4,
  },
  jobTitle: { flex: 1, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  jobMeta: { fontSize: 12, marginTop: 4 },
});
