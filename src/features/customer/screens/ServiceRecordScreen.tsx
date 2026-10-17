import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RouteProp } from '@react-navigation/native';

import {
  Button,
  Card,
  ErrorState,
  LoadingSpinner,
  Screen,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { useVisits } from '@features/customer/hooks';
import type { CustomerOrdersStackParamList } from '@navigation/types';

type Route = RouteProp<CustomerOrdersStackParamList, 'ServiceRecord'>;

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const pad = (n: number) => String(n).padStart(2, '0');

const toIso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Days of the month, padded with nulls so the first row aligns to its weekday. */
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
 * Customer-facing attendance calendar for one booking. Days the provider
 * marked as done are filled; blank cells = no record for that day. Shows a
 * monthly count summary.
 */
export const ServiceRecordScreen: React.FC = ({ route }: any) => {
  const typedRoute = route as Route;
  const { requestId } = typedRoute.params;
  const { theme } = useTheme();

  const now = new Date();
  const [monthOffset, setMonthOffset] = useState(0);
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const month = `${viewDate.getFullYear()}-${pad(viewDate.getMonth() + 1)}`;

  const { data, isLoading, isError, refetch } = useVisits(requestId, month);
  const visits = data?.visits ?? [];
  const doneSet = useMemo(
    () => new Set(visits.map(v => v.service_date)),
    [visits],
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

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Month header + switcher */}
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

        {/* Summary */}
        <Card style={styles.summaryCard}>
          <Text style={[styles.summaryCount, { color: theme.colors.primary }]}>
            {data?.total ?? visits.length}
          </Text>
          <Text
            style={[styles.summaryLabel, { color: theme.colors.textMuted }]}
          >
            {monthLabel} এ মোট সার্ভিস সম্পন্ন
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
            {/* Weekday header */}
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
                    <Text style={[styles.cellDay, { color: dayStyle(day).fg }]}>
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
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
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
  cellDay: { fontSize: 13, fontWeight: '600' },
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
});
