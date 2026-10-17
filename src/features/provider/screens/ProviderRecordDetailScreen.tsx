import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RouteProp } from '@react-navigation/native';

import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  Screen,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { useProviderVisits, useAddVisit } from '@features/provider/hooks';
import type { ProviderScheduleStackParamList } from '@navigation/types';

type Route = RouteProp<ProviderScheduleStackParamList, 'ProviderRecordDetail'>;

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const pad = (n: number) => String(n).padStart(2, '0');

const toIso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const buildMonthGrid = (year: number, month: number): (Date | null)[] => {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array(first.getDay()).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(new Date(year, month, d));
  }
  return cells;
};

/**
 * Provider's attendance calendar for one assigned job. Tap a day to mark
 * service as delivered (green); tapping an already-filled day is a no-op.
 */
export const ProviderRecordDetailScreen: React.FC = ({ route }: any) => {
  const typedRoute = route as Route;
  const { requestId } = typedRoute.params;
  const { theme } = useTheme();

  const now = new Date();
  const [monthOffset, setMonthOffset] = useState(0);
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const month = `${viewDate.getFullYear()}-${pad(viewDate.getMonth() + 1)}`;

  const { data, isLoading, isError, refetch } = useProviderVisits(
    requestId,
    month,
  );
  const addVisit = useAddVisit(requestId, month);

  const doneSet = useMemo(
    () => new Set((data?.visits ?? []).map(v => v.service_date)),
    [data],
  );

  const grid = useMemo(
    () => buildMonthGrid(viewDate.getFullYear(), viewDate.getMonth()),
    [monthOffset], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Done days are green; everything else stays plain so the calendar
  // reads cleanly and the filled days pop.
  const dayStyle = (day: Date): { bg: string; fg: string } =>
    doneSet.has(toIso(day))
      ? { bg: theme.colors.success, fg: theme.colors.textOnBrand }
      : { bg: theme.colors.surface, fg: theme.colors.text };

  const handleDayPress = (day: Date) => {
    const iso = toIso(day);
    if (doneSet.has(iso)) return; // already done — no-op
    Alert.alert('Mark as done?', `${iso} তারিখে সার্ভিস সম্পন্ন হয়েছে?`, [
      { text: 'বাতিল', style: 'cancel' },
      { text: 'Done', onPress: () => addVisit.mutate(iso) },
    ]);
  };

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Button
            variant="ghost"
            title="‹"
            onPress={() => setMonthOffset(o => o - 1)}
            style={styles.navBtn}
          />
          <Text style={[styles.monthLabel, { color: theme.colors.text }]}>
            {monthLabel}
          </Text>
          <Button
            variant="ghost"
            title="›"
            onPress={() => setMonthOffset(o => o + 1)}
            style={styles.navBtn}
          />
        </View>

        <Card style={styles.summaryCard}>
          <Text style={[styles.summaryCount, { color: theme.colors.primary }]}>
            {data?.total ?? doneSet.size}
          </Text>
          <Text
            style={[styles.summaryLabel, { color: theme.colors.textMuted }]}
          >
            এই মাসে সার্ভিস সম্পন্ন
          </Text>
        </Card>

        {isLoading ? (
          <LoadingSpinner />
        ) : isError ? (
          <ErrorState
            message="রেকর্ড লোড করা যায়নি"
            onRetry={() => refetch()}
          />
        ) : (
          <Card style={styles.calendarCard}>
            <View style={styles.weekRow}>
              {WEEKDAYS.map((d, i) => (
                <Text
                  key={i}
                  style={[styles.weekday, { color: theme.colors.textMuted }]}
                >
                  {d}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {grid.map((day, i) =>
                day ? (
                  <View
                    key={i}
                    style={[styles.cell, { backgroundColor: dayStyle(day).bg }]}
                  >
                    <Text
                      style={[styles.cellDay, { color: dayStyle(day).fg }]}
                      onPress={() => handleDayPress(day)}
                    >
                      {day.getDate()}
                    </Text>
                  </View>
                ) : (
                  <View key={i} style={styles.cell} />
                ),
              )}
            </View>

            <View style={styles.legendWrap}>
              <LegendDot bg={theme.colors.success} label="সার্ভিস সম্পন্ন" />
            </View>

            <Text style={[styles.tapHint, { color: theme.colors.textMuted }]}>
              দিন ট্যাপ করে সার্ভিস সম্পন্ন করুন
            </Text>
          </Card>
        )}
      </ScrollView>
    </Screen>
  );
};

const LegendDot: React.FC<{ bg: string; label: string }> = ({ bg, label }) => {
  const { theme } = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: bg }]} />
      <Text style={[styles.legendText, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navBtn: { minWidth: 44 },
  monthLabel: {
    fontSize: 18,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  summaryCount: { fontSize: 28, fontWeight: '800' },
  summaryLabel: { fontSize: 14, flexShrink: 1 },
  calendarCard: { padding: 12 },
  weekRow: { flexDirection: 'row', marginBottom: 6 },
  weekday: {
    width: `${100 / 7}%` as unknown as number,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / 7}%` as unknown as number,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    padding: 2,
  },
  cellDay: { fontSize: 13, fontWeight: '600', padding: 4 },
  legendWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontSize: 12 },
  tapHint: { fontSize: 12, marginTop: 8 },
});
