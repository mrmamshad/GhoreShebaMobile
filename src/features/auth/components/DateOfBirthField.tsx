import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@shared/theme';

/**
 * "Date of birth" picker.
 *
 * ## Why not the native OS date picker?
 *
 * The first pass of this field opened the platform's native date picker
 * (`@react-native-community/datetimepicker`). It worked, but the
 * Android Material calendar dialog defaults to *today* — so a
 * middle-aged user had to tap the "‹" arrow ~300 times to reach their
 * birth year, or fumble with the year-list overlay. Client feedback was
 * unanimous: "not easy". We also couldn't reliably re-theme the native
 * dialog to match the brand pink across every OEM.
 *
 * ## Design
 *
 * Three side-by-side wheel spinners — **Day / Month / Year** — inside a
 * bottom-sheet modal:
 *   - Year sits **first in the visual hierarchy of effort**: users can
 *     jump directly to `1975` without traversing decades of months.
 *   - Each wheel is a `FlatList` with `snapToInterval` = row height, so
 *     the item under the center highlight is always the selected value.
 *   - No external dependency (no `react-native-wheel-pick*` etc.).
 *   - Theming is fully driven by the JS palette, so it matches the app.
 *
 * ## Value contract
 *
 * - `value`: ISO `YYYY-MM-DD` (matches Laravel `date` cast) or `''`.
 * - `onChange`: called with the same ISO shape, or `''` when cleared.
 *
 * The trigger label still renders as `DD/MM/YYYY` — that's the format
 * customers here read most naturally.
 */

interface Props {
  label: string;
  value: string;
  onChange: (next: string) => void;
  error?: string;
  placeholder?: string;
}

/* ---------- constants ---------- */

const MIN_YEAR = 1900;
const DEFAULT_AGE = 25; // sensible starting anchor for an adult sign-up
const ROW_HEIGHT = 44;
const VISIBLE_ROWS = 5; // must be odd so a row is dead-center
const WHEEL_HEIGHT = ROW_HEIGHT * VISIBLE_ROWS;
// `VISIBLE_ROWS` must stay odd so a row can sit dead-center; the actual
// pixel center is derived from the measured wheel height (see Wheel
// onLayout) rather than a fixed row count.

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/* ---------- helpers ---------- */

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** ISO `YYYY-MM-DD` -> `DD/MM/YYYY`. Returns empty string on bad input. */
function isoToDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const [, y, mo, d] = m;
  return `${d}/${mo}/${y}`;
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/**
 * `new Date(y, m, 0).getDate()` is the classic "days-in-month" trick —
 * the 0th day of month m+1 is the last day of month m, so this
 * transparently handles leap years without a hard-coded table.
 */
function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

function parseIso(
  iso: string,
): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [, y, mo, d] = m;
  return { year: Number(y), month: Number(mo), day: Number(d) };
}

/* ---------- pure-JSX calendar icon ---------- */

/**
 * A tiny stylised calendar glyph built from plain <View>s.
 *
 * Structure:
 *   ┌───────────┐   ← top binder bar (accent)
 *   │▏         ▕│   ← two short "ring" tabs poking above the body
 *   │           │
 *   │           │
 *   └───────────┘   ← body with a rounded rectangle "date pill"
 *
 * The whole icon is driven by two knobs — `color` (accent) and `size`
 * (outer square edge, in px) — so callers can theme it without
 * fighting override styles. All internal dimensions scale linearly
 * off `size`, which means it stays visually balanced at 16, 20, or
 * 32 px equally.
 */
const CalendarIcon: React.FC<{ color: string; size?: number }> = ({
  color,
  size = 20,
}) => {
  const borderWidth = Math.max(1.5, size * 0.09);
  const headerHeight = size * 0.22;
  const ringWidth = size * 0.08;
  const ringHeight = size * 0.18;
  const dotSize = size * 0.24;

  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderWidth,
        borderColor: color,
        borderRadius: size * 0.18,
        overflow: 'hidden',
        // A tiny top offset lifts the "ring tabs" flush with the
        // header bar instead of clipping them behind the corner
        // radius — subtle but makes the shape read as a calendar
        // at a glance.
        paddingTop: ringHeight * 0.35,
        alignItems: 'center',
      }}
    >
      {/* Two ring tabs peeking above the header bar. */}
      <View
        style={{
          position: 'absolute',
          top: -ringHeight * 0.35,
          left: 0,
          right: 0,
          height: ringHeight,
          flexDirection: 'row',
          justifyContent: 'space-evenly',
        }}
      >
        <View
          style={{
            width: ringWidth,
            height: ringHeight,
            borderRadius: ringWidth * 0.4,
            backgroundColor: color,
          }}
        />
        <View
          style={{
            width: ringWidth,
            height: ringHeight,
            borderRadius: ringWidth * 0.4,
            backgroundColor: color,
          }}
        />
      </View>

      {/* Header binder bar. */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: headerHeight,
          backgroundColor: color,
        }}
      />

      {/* "Today" dot in the body — makes the glyph feel alive
          instead of an empty box. */}
      <View
        style={{
          marginTop: headerHeight + dotSize * 0.4,
          width: dotSize,
          height: dotSize,
          borderRadius: dotSize * 0.25,
          backgroundColor: color,
        }}
      />
    </View>
  );
};

/* ---------- one wheel column ---------- */

interface WheelProps {
  items: readonly (number | string)[];
  selectedIndex: number;
  onIndexChange: (nextIndex: number) => void;
  formatItem?: (item: number | string) => string;
  testID?: string;
}

/**
 * A snap-scrolling picker column. Renders `VISIBLE_ROWS` rows at once
 * (with padding above and below so the first / last real item can sit
 * on the center line), highlights the middle row with a subtle pill,
 * and reports the snapped index whenever momentum settles.
 */
const Wheel: React.FC<WheelProps> = React.memo(
  ({ items, selectedIndex, onIndexChange, formatItem, testID }) => {
    const { theme } = useTheme();
    const listRef = useRef<FlatList<number | string>>(null);
    // Measured height of the *rendered* wheel container (device-dependent:
    // font scale / density can inflate a real-world row beyond the
    // constant ROW_HEIGHT). Both the center highlight and the list's top
    // padding derive from this so the snapped row always lands dead-center.
    const [wheelHeight, setWheelHeight] = useState(WHEEL_HEIGHT);
    const centerOffset = Math.max(0, (wheelHeight - ROW_HEIGHT) / 2);
    // Track whether the user is actively dragging. We must NEVER call
    // `scrollToOffset` mid-drag / mid-momentum or Android freezes the
    // gesture (the imperative scroll cancels the touch stream, but the
    // FlatList keeps buffering events until the next momentum end).
    const isScrollingRef = useRef(false);

    // Re-center the highlight whenever the container measures (mount,
    // rotation, font-scale change). The first frame reports the fallback
    // WHEEL_HEIGHT — harmless, we re-run with the real value right after.
    const onWheelLayout = (e: LayoutChangeEvent) => {
      const h = e.nativeEvent.layout.height;
      if (h > 0 && h !== wheelHeight) setWheelHeight(h);
    };
    // Remember the last index we snapped to so we don't fight the user:
    // if the parent's `selectedIndex` matches what we already displayed,
    // there's nothing to sync.
    const lastAppliedIndexRef = useRef(selectedIndex);

    // Sync ONLY when the parent forces a value that differs from what the
    // wheel currently shows AND the user isn't touching it. Typical case:
    // the day wheel gets clamped from 31 → 30 because the month changed
    // to April while another wheel was being scrolled — we let that
    // gesture finish before snapping.
    useEffect(() => {
      if (isScrollingRef.current) return;
      if (lastAppliedIndexRef.current === selectedIndex) return;
      lastAppliedIndexRef.current = selectedIndex;
      listRef.current?.scrollToOffset({
        offset: selectedIndex * ROW_HEIGHT,
        animated: false,
      });
    }, [selectedIndex]);

    // Belt-and-braces mount alignment. `initialScrollIndex` on FlatList is
    // best-effort — on some Android builds the list mounts before layout
    // has settled and ends up parked at row 0 (which is why users on the
    // client's Samsung device were seeing the top years chopped off and
    // the pill highlighting the wrong row). Once we know the wheel has
    // been measured, force the imperative scroll one more time.
    const forceInitialScroll = () => {
      if (!listRef.current) return;
      if (isScrollingRef.current) return;
      listRef.current.scrollToOffset({
        offset: selectedIndex * ROW_HEIGHT,
        animated: false,
      });
    };

    const onScrollBeginDrag = () => {
      isScrollingRef.current = true;
    };

    const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      isScrollingRef.current = false;
      const raw = e.nativeEvent.contentOffset.y / ROW_HEIGHT;
      const next = Math.max(0, Math.min(items.length - 1, Math.round(raw)));
      lastAppliedIndexRef.current = next;
      if (next !== selectedIndex) onIndexChange(next);
    };

    // Row is memoised so scrolling through 127 years doesn't re-instantiate
    // every text style object on each frame. Selection styling is applied
    // via the overlay highlight, not per-row — that means row markup is
    // constant regardless of which row is "selected", and React can
    // aggressively bail out of re-renders while the wheel is spinning.
    const renderItem = ({ item }: ListRenderItemInfo<number | string>) => (
      <View style={styles.row}>
        <Text style={[styles.rowText, { color: theme.colors.text }]}>
          {formatItem ? formatItem(item) : String(item)}
        </Text>
      </View>
    );

    return (
      <View style={styles.wheel} testID={testID} onLayout={onWheelLayout}>
        {/* Center highlight pill — sits behind the rows. Because it's an
          overlay (not part of any row) we never have to re-render rows
          just because the selection changed. */}
        <View
          pointerEvents="none"
          style={[
            styles.centerHighlight,
            {
              top: centerOffset,
              height: ROW_HEIGHT,
              backgroundColor: theme.colors.primarySoft,
              borderColor: theme.colors.primary,
            },
          ]}
        />
        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={(item, idx) => `${item}-${idx}`}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          snapToInterval={ROW_HEIGHT}
          // `fast` decel makes the wheel feel snappy — the default
          // `normal` overshoots by 2–3 rows before landing.
          decelerationRate="fast"
          // Padding pushes the first item down to the center line and lets
          // the last item scroll up to the same position.
          contentContainerStyle={{
            paddingVertical: centerOffset,
          }}
          getItemLayout={(_, index) => ({
            length: ROW_HEIGHT,
            offset: ROW_HEIGHT * index,
            index,
          })}
          // Performance tuning for the 127-item year list. Defaults render
          // ~10 items and lazy-mount the rest — on a mid-range Android
          // that turns every scroll into a stutter. We render the entire
          // list up front (rows are cheap, just <Text/>) and disable
          // clipping so the OS scroller has a stable content size.
          initialNumToRender={items.length}
          maxToRenderPerBatch={items.length}
          windowSize={21}
          removeClippedSubviews={false}
          // Start scrolled to the initial value without a jank of
          // "top → target". `getItemLayout` above makes this synchronous.
          initialScrollIndex={selectedIndex}
          onScrollBeginDrag={onScrollBeginDrag}
          onMomentumScrollEnd={onMomentumEnd}
          // Fallback re-align once the FlatList has real dimensions —
          // fixes the Android case where `initialScrollIndex` silently
          // misses and the wheel opens parked at 1900/January/1.
          onLayout={forceInitialScroll}
          onScrollToIndexFailed={info => {
            // Very rarely `initialScrollIndex` fires before content is
            // measured. Retry on the next frame using the pre-computed
            // per-item length.
            requestAnimationFrame(() => {
              listRef.current?.scrollToOffset({
                offset: info.index * ROW_HEIGHT,
                animated: false,
              });
            });
          }}
        />
      </View>
    );
  },
  (prev, next) => {
    // Custom memo bailout: only re-render if the item list actually changed
    // (e.g. days shrank because of the month), or if the parent forced a
    // programmatic selection change. Ignoring `formatItem`/`onIndexChange`
    // identity is safe because the parent always passes fresh inline
    // arrow functions but their behaviour only depends on the current
    // `items`, which we already compare.
    return (
      prev.items === next.items && prev.selectedIndex === next.selectedIndex
    );
  },
);

Wheel.displayName = 'Wheel';

/* ---------- main component ---------- */

export const DateOfBirthField: React.FC<Props> = ({
  label,
  value,
  onChange,
  error,
  placeholder = 'DD/MM/YYYY',
}) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [pickerVisible, setPickerVisible] = useState(false);

  // ---- source of truth INSIDE the modal ----
  // We keep the wheels' state local, then commit to `onChange` on "Set".
  // This lets the user cancel changes and keeps every wheel change
  // cheap (no round-trip through the parent form on every tick).
  const today = new Date();
  const currentYear = today.getFullYear();
  const defaultYear = currentYear - DEFAULT_AGE;

  const initial = useMemo(() => {
    const parsed = parseIso(value);
    return parsed ?? { year: defaultYear, month: 1, day: 1 };
  }, [value, defaultYear]);

  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [day, setDay] = useState(initial.day);

  // Reset local wheel state each time the modal is (re)opened so the
  // user sees either the committed value or the sensible default —
  // never a stale in-progress selection from a previous cancel.
  useEffect(() => {
    if (pickerVisible) {
      setYear(initial.year);
      setMonth(initial.month);
      setDay(initial.day);
    }
  }, [pickerVisible, initial]);

  // Years descending (2026, 2025, …, 1900) so recent years are near the
  // top of the wheel — usually the fastest starting point.
  const years = useMemo(() => {
    const out: number[] = [];
    for (let y = currentYear; y >= MIN_YEAR; y--) out.push(y);
    return out;
  }, [currentYear]);

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);

  // Days depend on the current (year, month) so Feb 29 doesn't leak
  // into a non-leap year. If the current `day` no longer fits, clamp
  // it to the last valid day of the new month.
  const maxDay = daysInMonth(year, month);
  const days = useMemo(
    () => Array.from({ length: maxDay }, (_, i) => i + 1),
    [maxDay],
  );

  useEffect(() => {
    if (day > maxDay) setDay(maxDay);
  }, [day, maxDay]);

  const yearIndex = Math.max(0, years.indexOf(year));
  const monthIndex = Math.max(0, month - 1);
  const dayIndex = Math.max(0, day - 1);

  const commit = () => {
    // Guard against a future birth date (can happen if the user picks
    // the current year and a future month/day). We clamp to today.
    const picked = new Date(year, month - 1, day);
    const final = picked > today ? today : picked;
    onChange(toIso(final.getFullYear(), final.getMonth() + 1, final.getDate()));
    setPickerVisible(false);
  };

  const display = isoToDisplay(value);
  const showPlaceholder = !display;
  const borderColor = error
    ? theme.colors.danger
    : pickerVisible
    ? theme.colors.primary
    : theme.colors.border;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: theme.colors.textMuted }]}>
        {label}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setPickerVisible(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            borderColor,
            borderRadius: theme.radius.md,
            backgroundColor: pressed
              ? theme.colors.surfaceMuted
              : theme.colors.surface,
          },
        ]}
      >
        <Text
          style={[
            styles.value,
            {
              color: showPlaceholder
                ? theme.colors.textMuted
                : theme.colors.text,
            },
          ]}
        >
          {showPlaceholder ? placeholder : display}
        </Text>
        {display ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear date"
            onPress={() => onChange('')}
            hitSlop={8}
            style={styles.clearBtn}
          >
            <Text
              style={[styles.clearGlyph, { color: theme.colors.textMuted }]}
            >
              ✕
            </Text>
          </Pressable>
        ) : (
          // Pure-JSX calendar icon. Replaces the previous `📅` emoji
          // which rendered as the OS's default (often chunky, glossy,
          // and off-brand — Samsung One UI in particular ships a
          // green-tabbed calendar that clashed with the pink theme).
          // Building it from <View>s means it always picks up the
          // current theme accent, works in dark mode later on, and
          // needs zero SVG / icon-font dependencies.
          <CalendarIcon color={theme.colors.primary} size={20} />
        )}
      </Pressable>

      {error ? (
        <Text style={[styles.error, { color: theme.colors.danger }]}>
          {error}
        </Text>
      ) : null}

      <Modal
        visible={pickerVisible}
        transparent
        animationType={Platform.OS === 'ios' ? 'slide' : 'fade'}
        onRequestClose={() => setPickerVisible(false)}
      >
        {/*
          Layout: absolute-positioned backdrop TAP TARGET on top, then
          the sheet rendered as a sibling below.

          Why not wrap the sheet in the backdrop `Pressable`? On Android
          a parent `Pressable` (even one without an `onPressIn`) claims
          the responder for any touch that starts inside its bounds.
          When the wheel's `FlatList` sits inside that Pressable the
          native ScrollView never wins the gesture arena — the user can
          scroll with a mouse wheel (which is a Scroll event, not a
          touch responder claim) but not with a finger drag.
        */}
        <View style={styles.modalRoot}>
          <Pressable
            style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]}
            onPress={() => setPickerVisible(false)}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderTopLeftRadius: theme.radius.lg,
                borderTopRightRadius: theme.radius.lg,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View style={styles.handle} />

            <Text
              style={[
                styles.title,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.sizes?.lg ?? 18,
                  fontWeight: theme.typography.weights.semibold,
                },
              ]}
            >
              {label}
            </Text>

            <Text
              style={[styles.selectionSummary, { color: theme.colors.primary }]}
            >
              {pad2(day)} / {pad2(month)} / {year}
            </Text>

            {/* Column labels above the wheels. */}
            <View style={styles.columnLabels}>
              <Text
                style={[styles.columnLabel, { color: theme.colors.textMuted }]}
              >
                Day
              </Text>
              <Text
                style={[styles.columnLabel, { color: theme.colors.textMuted }]}
              >
                Month
              </Text>
              <Text
                style={[styles.columnLabel, { color: theme.colors.textMuted }]}
              >
                Year
              </Text>
            </View>

            <View style={[styles.wheelsRow, { height: WHEEL_HEIGHT }]}>
              <Wheel
                items={days}
                selectedIndex={dayIndex}
                onIndexChange={idx => {
                  const next = days[idx];
                  if (next !== undefined) setDay(next);
                }}
                formatItem={n => pad2(Number(n))}
                testID="dob-wheel-day"
              />
              <Wheel
                items={months}
                selectedIndex={monthIndex}
                onIndexChange={idx => {
                  const next = months[idx];
                  if (next !== undefined) setMonth(next);
                }}
                formatItem={n => MONTHS_EN[Number(n) - 1] ?? ''}
                testID="dob-wheel-month"
              />
              <Wheel
                items={years}
                selectedIndex={yearIndex}
                onIndexChange={idx => {
                  const next = years[idx];
                  if (next !== undefined) setYear(next);
                }}
                testID="dob-wheel-year"
              />
            </View>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPickerVisible(false)}
                style={({ pressed }) => [
                  styles.actionBtn,
                  {
                    backgroundColor: pressed
                      ? theme.colors.surfaceMuted
                      : theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[styles.actionText, { color: theme.colors.textMuted }]}
                >
                  Cancel
                </Text>
              </Pressable>
              <View style={{ width: 12 }} />
              <Pressable
                accessibilityRole="button"
                onPress={commit}
                style={({ pressed }) => [
                  styles.actionBtn,
                  styles.actionPrimary,
                  {
                    backgroundColor: pressed
                      ? theme.colors.primaryStrong
                      : theme.colors.primary,
                    borderColor: theme.colors.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: theme.colors.textOnBrand, fontWeight: '700' },
                  ]}
                >
                  Set date
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 14 },
  label: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  trigger: {
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: { fontSize: 15, fontWeight: '500', flex: 1 },
  clearBtn: { paddingHorizontal: 4, paddingVertical: 2 },
  clearGlyph: { fontSize: 14, fontWeight: '600' },
  error: { fontSize: 12, marginTop: 6 },

  /* modal */
  // Root fills the modal so the sheet can be pinned to the bottom while
  // the backdrop sits as an absolute-positioned overlay above the empty
  // space (not around the sheet — see the comment where it's rendered).
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  // Backdrop is absolute so it doesn't wrap the sheet — this keeps it
  // from stealing responder rights for the wheel drags. `zIndex: 0`
  // ensures the sheet's default stacking order (rendered later, so
  // paints on top) stays intact.
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  sheet: { paddingHorizontal: 16, paddingTop: 8, zIndex: 1 },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#0002',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: { marginBottom: 4, textAlign: 'center' },
  selectionSummary: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: 1,
  },
  columnLabels: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 4,
  },
  columnLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    flex: 1,
    textAlign: 'center',
  },
  wheelsRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  wheel: { flex: 1, overflow: 'hidden' },
  centerHighlight: {
    position: 'absolute',
    left: 4,
    right: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  row: {
    height: ROW_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowText: {},
  actions: {
    flexDirection: 'row',
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionPrimary: {},
  actionText: { fontSize: 15, fontWeight: '600' },
});
