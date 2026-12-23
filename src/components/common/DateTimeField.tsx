import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@shared/theme';

/**
 * DateTimeField — Bengali-user-friendly date/time picker.
 *
 * The original implementation delegated to `@react-native-community/datetimepicker`
 * which renders the Material calendar + analog clock face on Android. Clients
 * (especially non-technical caregivers and elderly customers) found those
 * confusing. We replaced the internals with a custom bottom-sheet-style modal
 * that shows large tappable day/time chips instead.
 *
 * Public API — props + emitted string formats — is unchanged, so no calling
 * screen needs to be updated.
 *
 *   - mode "date":  value = "YYYY-MM-DD"
 *   - mode "time":  value = "HH:MM" (24h)
 */

export type DateTimeFieldMode = 'date' | 'time';

interface Props {
  label: string;
  mode: DateTimeFieldMode;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string;
  hint?: string;
  disabled?: boolean;
  clearable?: boolean;
  /**
   * For time mode. Defaults to full 24-hour coverage (00:00 → 23:30) in
   * 30-minute steps so customers can book night-time / emergency care.
   * Screens that want to constrain to office hours can override.
   */
  timeStartHour?: number;
  timeEndHour?: number;
  timeStepMinutes?: number;
  /**
   * For date mode. Number of upcoming days to show as chips (default 30).
   */
  daysAhead?: number;
}

/* ---------- serialisation helpers ---------- */

const pad2 = (n: number) => String(n).padStart(2, '0');

const toDateString = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const toTimeString = (d: Date) =>
  `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const parseDate = (value: string): Date | null => {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [, y, mo, d] = m;
  const dt = new Date(Number(y), Number(mo) - 1, Number(d));
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const parseTime = (value: string): { h: number; m: number } | null => {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!m) return null;
  return { h: Number(m[1]), m: Number(m[2]) };
};

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const startOfDay = (d: Date) => {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
};

const addDays = (d: Date, n: number) => {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
};

const formatDisplay = (mode: DateTimeFieldMode, value: string): string => {
  if (!value) return '';
  if (mode === 'date') {
    const d = parseDate(value);
    if (!d) return value;
    return d.toLocaleDateString(undefined, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  const t = parseTime(value);
  if (!t) return value;
  const d = new Date();
  d.setHours(t.h, t.m, 0, 0);
  return d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatTimeChip = (h: number, m: number) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

/* ---------- component ---------- */

export const DateTimeField: React.FC<Props> = ({
  label,
  mode,
  value,
  onChange,
  placeholder,
  minimumDate,
  maximumDate,
  error,
  hint,
  disabled,
  clearable,
  timeStartHour = 0,
  timeEndHour = 24,
  timeStepMinutes = 30,
  daysAhead = 30,
}) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);

  const displayText = formatDisplay(mode, value);
  const showPlaceholder = !displayText;

  const open = useCallback(() => {
    if (!disabled) setVisible(true);
  }, [disabled]);

  const close = useCallback(() => setVisible(false), []);

  const clear = useCallback(() => onChange(''), [onChange]);

  /* -------- build date chips -------- */
  const dateOptions = useMemo(() => {
    const today = startOfDay(new Date());
    const min = minimumDate ? startOfDay(minimumDate) : today;
    const max = maximumDate ? startOfDay(maximumDate) : null;
    const out: Date[] = [];
    for (let i = 0; i < daysAhead; i++) {
      const d = addDays(today, i);
      if (d < min) continue;
      if (max && d > max) break;
      out.push(d);
    }
    return out;
  }, [minimumDate, maximumDate, daysAhead]);

  /* -------- build time chips -------- */
  const timeOptions = useMemo(() => {
    const out: { h: number; m: number }[] = [];
    // Stop strictly before endHour so `endHour = 24` yields 23:30 as the
    // last slot without producing 24:00 (invalid time).
    for (let h = timeStartHour; h < timeEndHour; h++) {
      for (let m = 0; m < 60; m += timeStepMinutes) {
        out.push({ h, m });
      }
    }
    return out;
  }, [timeStartHour, timeEndHour, timeStepMinutes]);

  const selectedDate = mode === 'date' ? parseDate(value) : null;
  const selectedTime = mode === 'time' ? parseTime(value) : null;

  const borderColor = error ? theme.colors.danger : theme.colors.border;

  const handlePickDate = (d: Date) => {
    onChange(toDateString(d));
    close();
  };

  const handlePickTime = (h: number, m: number) => {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    onChange(toTimeString(d));
    close();
  };

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>
        {label}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        onPress={open}
        style={({ pressed }) => [
          styles.field,
          {
            borderColor,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
            opacity: disabled ? 0.6 : pressed ? 0.9 : 1,
          },
        ]}
      >
        <Text
          style={[
            styles.value,
            {
              color: showPlaceholder
                ? theme.colors.placeholder
                : theme.colors.text,
            },
          ]}
          numberOfLines={1}
        >
          {showPlaceholder ? placeholder ?? 'Tap to select' : displayText}
        </Text>

        {clearable && value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear"
            onPress={clear}
            hitSlop={10}
            style={styles.clearBtn}
          >
            <Text style={[styles.clearText, { color: theme.colors.primary }]}>
              Clear
            </Text>
          </Pressable>
        ) : null}
      </Pressable>

      {error ? (
        <Text style={[styles.helper, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
          {hint}
        </Text>
      ) : null}

      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={close}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
          onPress={close}
        >
          {/* Prevent taps inside the sheet from dismissing */}
          <Pressable
            onPress={() => {}}
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surface,
                borderTopLeftRadius: theme.radius.xl,
                borderTopRightRadius: theme.radius.xl,
                // Keep the footer above the navigation bar (Android 15+).
                paddingBottom: insets.bottom + 20,
              },
            ]}
          >
            <View style={styles.grabber}>
              <View
                style={[
                  styles.grabberBar,
                  { backgroundColor: theme.colors.border },
                ]}
              />
            </View>

            <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>
              {mode === 'date' ? 'Choose a date' : 'Choose a time'}
            </Text>
            <Text
              style={[styles.sheetHint, { color: theme.colors.textMuted }]}
            >
              {mode === 'date'
                ? 'Tap the day that works for you.'
                : 'Tap the time slot that works for you.'}
            </Text>

            {mode === 'date' ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.dateList}
              >
                {dateOptions.map(d => {
                  const isSelected =
                    selectedDate !== null && sameDay(selectedDate, d);
                  const isToday = sameDay(d, new Date());
                  const isTomorrow = sameDay(d, addDays(new Date(), 1));
                  const labelDay = d.toLocaleDateString(undefined, {
                    weekday: 'short',
                  });
                  const labelDate = d.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });
                  const badge = isToday
                    ? 'Today'
                    : isTomorrow
                    ? 'Tomorrow'
                    : null;
                  return (
                    <Pressable
                      key={d.toISOString()}
                      onPress={() => handlePickDate(d)}
                      style={({ pressed }) => [
                        styles.dateRow,
                        {
                          borderColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.border,
                          backgroundColor: isSelected
                            ? theme.colors.primarySoft
                            : theme.colors.surface,
                          borderRadius: theme.radius.md,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <View style={styles.dateRowLeft}>
                        <Text
                          style={[
                            styles.dayName,
                            { color: theme.colors.textMuted },
                          ]}
                        >
                          {labelDay}
                        </Text>
                        <Text
                          style={[
                            styles.dayDate,
                            { color: theme.colors.text },
                          ]}
                        >
                          {labelDate}
                        </Text>
                      </View>
                      {badge ? (
                        <View
                          style={[
                            styles.badge,
                            {
                              backgroundColor: theme.colors.primarySoft,
                              borderRadius: theme.radius.pill,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              { color: theme.colors.primaryStrong },
                            ]}
                          >
                            {badge}
                          </Text>
                        </View>
                      ) : null}
                      {isSelected ? (
                        <Text
                          style={[
                            styles.check,
                            { color: theme.colors.primary },
                          ]}
                        >
                          ✓
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
                {dateOptions.length === 0 ? (
                  <Text
                    style={[
                      styles.emptyText,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    No available dates.
                  </Text>
                ) : null}
              </ScrollView>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.timeGrid}
              >
                {timeOptions.map(({ h, m }) => {
                  const isSelected =
                    selectedTime !== null &&
                    selectedTime.h === h &&
                    selectedTime.m === m;
                  return (
                    <Pressable
                      key={`${h}:${m}`}
                      onPress={() => handlePickTime(h, m)}
                      style={({ pressed }) => [
                        styles.timeChip,
                        {
                          borderColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.border,
                          backgroundColor: isSelected
                            ? theme.colors.primarySoft
                            : theme.colors.surface,
                          borderRadius: theme.radius.md,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.timeChipText,
                          {
                            color: isSelected
                              ? theme.colors.primaryStrong
                              : theme.colors.text,
                          },
                        ]}
                      >
                        {formatTimeChip(h, m)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.sheetFooter}>
              <Pressable
                accessibilityRole="button"
                onPress={close}
                style={({ pressed }) => [
                  styles.footerBtn,
                  {
                    backgroundColor: theme.colors.surfaceMuted,
                    borderRadius: theme.radius.md,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={[styles.footerBtnText, { color: theme.colors.text }]}
                >
                  Cancel
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  label: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  value: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 12,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  clearText: { fontWeight: '600', fontSize: 13 },
  helper: { fontSize: 12, marginTop: 6 },

  /* ---------- bottom sheet ---------- */
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    paddingHorizontal: 16,
    paddingTop: 8,
    maxHeight: '85%',
  },
  grabber: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  grabberBar: {
    width: 44,
    height: 4,
    borderRadius: 2,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 4,
  },
  sheetHint: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },

  /* date list */
  dateList: {
    paddingBottom: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  dateRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  dayName: {
    fontSize: 13,
    fontWeight: '600',
    marginRight: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  dayDate: {
    fontSize: 16,
    fontWeight: '600',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginRight: 8,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  check: {
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },

  /* time grid */
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  timeChip: {
    width: '31%',
    paddingVertical: 14,
    marginBottom: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeChipText: {
    fontSize: 15,
    fontWeight: '600',
  },

  /* footer */
  sheetFooter: {
    marginTop: 8,
  },
  footerBtn: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
