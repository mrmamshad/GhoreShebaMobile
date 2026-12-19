import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAuth } from '@features/auth';
import { providerApi } from '@features/provider/api';
import {
  providerQueryKeys,
  useAcceptTask,
  useNotificationSound,
  useRejectTask,
  useSchedule,
  useSetAvailability,
  useTodaySnapshot,
} from '@features/provider/hooks';
import type { ProviderServiceRequest } from '@features/provider/api';
import { useUnreadNotificationCount } from '@features/notifications';
import { getApiErrorMessage } from '@shared/api';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  MyShiftText,
  Screen,
  StatusPill,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ProviderTodayStackParamList } from '@navigation/types';

type Nav = NativeStackNavigationProp<ProviderTodayStackParamList, 'Today'>;

const bellIconAsset = require('../../../../assets/brand/bell.png');

const greeting = (name?: string | null) => {
  const hour = new Date().getHours();
  const prefix =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const shortName = name?.split(/\s+/)[0] ?? 'there';
  return `${prefix}, ${shortName}`;
};

const parseJobStart = (job: ProviderServiceRequest): Date | null => {
  if (!job.start_date) return null;
  const time = job.start_time ?? '00:00:00';
  const iso = `${job.start_date}T${time}`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

const humanCountdown = (target: Date | null, now: Date): string => {
  if (!target) return '';
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) return 'starts now';
  const totalMin = Math.floor(diffMs / 60_000);
  if (totalMin < 60) return `in ${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `in ${h} h` : `in ${h}h ${m}m`;
};

const formatTime = (job: ProviderServiceRequest): string => {
  const d = parseJobStart(job);
  if (!d) return job.start_time ?? '';
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Format a Date as an ISO YYYY-MM-DD string in the *local* timezone.
 *
 * The provider schedule API returns `start_date` / `end_date` as pure
 * calendar strings (no time component), so we must compare against the
 * user's local calendar day rather than UTC — otherwise a job on Jul 27
 * local time looks like Jul 26 when the device is west of UTC.
 */
const formatLocalIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Returns true when a job's inclusive `[start_date, end_date]` window
 * contains the given local calendar day. Jobs without an `end_date` are
 * treated as single-day at `start_date`, matching the schedule view's
 * fan-out behaviour.
 */
const jobCoversDay = (
  job: ProviderServiceRequest,
  localIso: string,
): boolean => {
  const startIso = job.start_date ?? '';
  if (!startIso) return false;
  const endIso = job.end_date ?? startIso;
  // String comparison is safe here because both operands are ISO
  // calendar-day strings of the exact same length.
  return startIso <= localIso && localIso <= endIso;
};

interface JobRowProps {
  job: ProviderServiceRequest;
  onPress: () => void;
}

const LaterJobRow: React.FC<JobRowProps> = ({ job, onPress }) => {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.laterRow,
        { borderBottomColor: theme.colors.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <View
        style={[
          styles.laterDot,
          { backgroundColor: theme.colors.primary + '60' },
        ]}
      />
      <View style={styles.laterBody}>
        <Text style={[styles.laterTime, { color: theme.colors.textMuted }]}>
          {formatTime(job)}
        </Text>
        <Text
          style={[styles.laterTitle, { color: theme.colors.text }]}
          numberOfLines={1}
        >
          {job.service_package?.name ?? 'Service'}
        </Text>
        <Text
          style={[styles.laterMeta, { color: theme.colors.textMuted }]}
          numberOfLines={1}
        >
          {job.customer?.name ?? 'Patient'}
        </Text>
        <MyShiftText
          shifts={job.my_shifts}
          style={[styles.laterMeta, { color: theme.colors.primary }]}
        />
      </View>
      <StatusPill status={job.status} />
    </Pressable>
  );
};

export const TodayScreen: React.FC = () => {
  const { theme } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<Nav>();
  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const qc = useQueryClient();

  const { data, isLoading, isError, error, refetch, isRefetching } =
    useTodaySnapshot();
  // Pull the current week's schedule so multi-day jobs whose window
  // covers today (but whose `start_date` isn't today) also surface on
  // the Today dashboard. Without this, an ongoing multi-day booking
  // shows up on the Schedule tab but leaves the Today tab in an
  // incorrect "No upcoming job" state.
  const todayIso = useMemo(() => formatLocalIsoDate(new Date()), []);
  const { data: schedule } = useSchedule(todayIso);
  const setAvailability = useSetAvailability();
  const { soundEnabled, openNotificationSettings } = useNotificationSound();

  // Local tick every 30s so the countdown updates between server refetches.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const startMutation = useMutation({
    mutationFn: (id: number) => providerApi.startTask(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: providerQueryKeys.today() });
      qc.invalidateQueries({ queryKey: providerQueryKeys.all });
    },
    onError: err =>
      Alert.alert('Could not start', getApiErrorMessage(err, 'Try again')),
  });

  // Accept / Reject flows for pending-response assignments. Surfaced
  // directly in the NEXT UP card so the provider can respond without
  // opening Task Detail — matches the same UX on MyTasksScreen.
  const acceptMutation = useAcceptTask();
  const rejectMutation = useRejectTask();

  const respondAccept = useCallback(
    (id: number) => {
      acceptMutation.mutate(id, {
        onError: err =>
          Alert.alert(
            'Could not accept',
            getApiErrorMessage(err, 'Try again.'),
          ),
      });
    },
    [acceptMutation],
  );

  const respondReject = useCallback(
    (id: number) => {
      const submit = (reason?: string) =>
        rejectMutation.mutate(
          { id, reason },
          {
            onError: err =>
              Alert.alert(
                'Could not reject',
                getApiErrorMessage(err, 'Try again.'),
              ),
          },
        );
      Alert.alert(
        'Reject this assignment?',
        'The admin will need to reassign this job to someone else.',
        [
          { text: 'Keep it', style: 'cancel' },
          {
            text: 'Reject',
            style: 'destructive',
            onPress: () => {
              if (Platform.OS === 'ios' && Alert.prompt) {
                Alert.prompt(
                  'Reason (optional)',
                  'Let the admin know why you can\u2019t take this job.',
                  [
                    { text: 'Skip', style: 'cancel', onPress: () => submit() },
                    {
                      text: 'Submit',
                      onPress: (reason?: string) =>
                        submit((reason ?? '').trim() || undefined),
                    },
                  ],
                  'plain-text',
                );
              } else {
                submit();
              }
            },
          },
        ],
      );
    },
    [rejectMutation],
  );

  const navigateToAddress = useCallback((address?: string | null) => {
    if (!address) return;
    const encoded = encodeURIComponent(address);
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;
    Linking.canOpenURL(url)
      .then(ok => (ok ? Linking.openURL(url) : null))
      .catch(() => Alert.alert('Unable to open Maps'));
  }, []);

  /**
   * Merge the backend's `today_jobs` (jobs whose *start_date* is today)
   * with schedule jobs whose date window *covers* today (multi-day
   * bookings that started earlier). We dedupe by id. Cancelled jobs
   * are excluded since they don't represent work anymore, but completed
   * jobs are kept so the provider can still see what they finished
   * today (they surface in a separate "Completed today" section).
   */
  const todaysJobs = useMemo(() => {
    const merged = new Map<number, ProviderServiceRequest>();
    (data?.today_jobs ?? []).forEach(j => {
      if (j.status === 'cancelled') return;
      merged.set(j.id, j);
    });
    (schedule?.jobs ?? []).forEach(j => {
      if (merged.has(j.id)) return;
      if (!jobCoversDay(j, todayIso)) return;
      if (j.status === 'cancelled') return;
      merged.set(j.id, j);
    });
    // Chronological by start_time so the earliest job is first — this
    // matches the ordering the backend uses for today_jobs and the
    // schedule view.
    return Array.from(merged.values()).sort((a, b) =>
      (a.start_time ?? '').localeCompare(b.start_time ?? ''),
    );
  }, [data?.today_jobs, schedule?.jobs, todayIso]);

  const isTerminal = (j: ProviderServiceRequest) => j.status === 'completed';

  /**
   * Prefer the backend-selected `next_up` (it may include richer state
   * we don't reproduce client-side). If the backend didn't nominate
   * one, fall back to the earliest non-terminal job that covers today.
   */
  const nextUp: ProviderServiceRequest | null = useMemo(() => {
    // Prioritise jobs that need the provider's response so a fresh
    // push notification lands them in the hero card immediately.
    // Otherwise fall back to the backend's picked next_up, then any
    // non-terminal.
    const needsResp = (j: ProviderServiceRequest) =>
      j.assignment_status === 'pending_response' ||
      j.assignment_status === 'broadcast_pool';
    const pending = todaysJobs.find(needsResp);
    if (pending) return pending;
    if (data?.next_up) return data.next_up;
    return todaysJobs.find(j => !isTerminal(j)) ?? null;
  }, [data?.next_up, todaysJobs]);

  const laterJobs = useMemo(
    () => todaysJobs.filter(j => j.id !== nextUp?.id && !isTerminal(j)),
    [todaysJobs, nextUp?.id],
  );

  const completedToday = useMemo(
    () => todaysJobs.filter(j => isTerminal(j) && j.id !== nextUp?.id),
    [todaysJobs, nextUp?.id],
  );

  const nextUpTarget = nextUp ? parseJobStart(nextUp) : null;
  const countdown = humanCountdown(nextUpTarget, now);

  if (isLoading) return <LoadingSpinner />;

  if (isError || !data) {
    return (
      <ErrorState
        message={getApiErrorMessage(error) ?? "Couldn't load today."}
        onRetry={refetch}
      />
    );
  }

  const availabilityValue = setAvailability.isPending
    ? setAvailability.variables ?? data.is_available
    : data.is_available;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { padding: theme.spacing.lg, gap: theme.spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
        }
      >
        {/* Greeting */}
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.eyebrow, { color: theme.colors.textMuted }]}>
              TODAY ·{' '}
              {now.toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </Text>
            <Text style={[styles.greeting, { color: theme.colors.text }]}>
              {greeting(user?.name)}
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
            {(() => {
              // Prefer the merged list so multi-day jobs count toward the
              // header, but fall back to the backend counts when the
              // merge produced the same result (avoids ever showing a
              // number lower than what the backend reported).
              const total = Math.max(todaysJobs.length, data.today_count);
              const active = Math.max(
                todaysJobs.filter(j => j.status === 'active').length,
                data.active_count,
              );
              const done = todaysJobs.filter(
                j => j.status === 'completed',
              ).length;
              if (total === 0) return 'No jobs today. Take a breather.';
              const parts = [
                `You have ${total} job${total === 1 ? '' : 's'} today`,
              ];
              if (active > 0) parts.push(`${active} active`);
              if (done > 0) parts.push(`${done} completed`);
              return parts.join(' · ') + '.';
            })()}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            hitSlop={10}
            onPress={() => navigation.navigate('Notifications')}
            style={({ pressed }) => [
              styles.bellButton,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Image
              source={bellIconAsset}
              style={styles.bellIcon}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
            {unreadCount > 0 ? (
              <View
                style={[styles.bellBadge, { backgroundColor: theme.colors.danger }]}
              >
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* Notification sound banner — shown only when the push channel
            has sound muted. Tapping Enable jumps to the system's
            notification settings for this app (Android won't let the app
            flip that toggle itself). Re-checks on focus so the banner
            disappears once the user returns with sound on. */}
        {soundEnabled === false ? (
          <Card
            style={
              {
                ...styles.soundBanner,
                borderColor: theme.colors.warning + '55',
              } as ViewStyle
            }
          >
            <View style={styles.soundBannerText}>
              <Text
                style={[styles.soundBannerTitle, { color: theme.colors.text }]}
              >
                New-job notification sound is off
              </Text>
              <Text
                style={[
                  styles.soundBannerHint,
                  { color: theme.colors.textMuted },
                ]}
              >
                You won&apos;t hear alerts when new jobs arrive. Enable sound in
                your phone&apos;s notification settings.
              </Text>
            </View>
            <Button
              title="Enable sound"
              variant="outline"
              onPress={openNotificationSettings}
            />
          </Card>
        ) : null}

        {/* Next up card */}
        {nextUp ? (
          <Card style={styles.nextUpCard}>
            <View style={styles.nextUpHeader}>
              <Text style={[styles.badge, { color: theme.colors.primary }]}>
                NEXT UP
              </Text>
              {countdown ? (
                <Text style={[styles.countdown, { color: theme.colors.text }]}>
                  {countdown}
                </Text>
              ) : null}
            </View>
            <Text
              style={[styles.nextUpTitle, { color: theme.colors.text }]}
              numberOfLines={2}
            >
              {nextUp.service_package?.name ?? 'Service'}
            </Text>
            <Text
              style={[styles.nextUpCustomer, { color: theme.colors.textMuted }]}
            >
              {nextUp.customer?.name ?? 'Patient'} · {formatTime(nextUp)}
            </Text>
            {nextUp.customer?.address ? (
              <Text
                style={[
                  styles.nextUpAddress,
                  { color: theme.colors.textMuted },
                ]}
                numberOfLines={2}
              >
                📍 {nextUp.customer.address}
              </Text>
            ) : null}

            <View style={styles.nextUpActions}>
              {nextUp.assignment_status === 'pending_response' ||
              nextUp.assignment_status === 'broadcast_pool' ? (
                // Awaiting-response: show Accept + Reject inline so the
                // provider can respond without opening Task Detail.
                // Also covers `broadcast_pool` jobs where any provider
                // can be the first to accept. Once accepted, this
                // block flips to the normal Start job / View details
                // flow below.
                <>
                  <Button
                    title="Accept"
                    loading={acceptMutation.isPending}
                    disabled={rejectMutation.isPending}
                    onPress={() => respondAccept(nextUp.id)}
                  />
                  <Button
                    title="Reject"
                    variant="outline"
                    loading={rejectMutation.isPending}
                    disabled={acceptMutation.isPending}
                    onPress={() => respondReject(nextUp.id)}
                  />
                </>
              ) : nextUp.status === 'active' ? (
                <Button
                  title="View details"
                  onPress={() =>
                    navigation.navigate('TaskDetail', { requestId: nextUp.id })
                  }
                />
              ) : nextUp.status === 'assigned' ||
                nextUp.status === 'pending' ? (
                <Button
                  title="Start job"
                  loading={startMutation.isPending}
                  onPress={() => startMutation.mutate(nextUp.id)}
                />
              ) : (
                <Button
                  title="View details"
                  variant="secondary"
                  onPress={() =>
                    navigation.navigate('TaskDetail', { requestId: nextUp.id })
                  }
                />
              )}
              {nextUp.customer?.address ? (
                <Button
                  title="Navigate"
                  variant="secondary"
                  onPress={() => navigateToAddress(nextUp.customer?.address)}
                />
              ) : null}
            </View>
          </Card>
        ) : (
          <Card>
            <EmptyState
              title={
                completedToday.length > 0
                  ? 'All jobs completed'
                  : 'No upcoming job'
              }
              message={
                completedToday.length > 0
                  ? "Nice work — you're done for today. See finished jobs below."
                  : "You're all caught up. Fresh jobs will appear here when assigned."
              }
            />
          </Card>
        )}

        {/* Later today */}
        {laterJobs.length > 0 ? (
          <View>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              LATER TODAY
            </Text>
            <Card>
              {laterJobs.map(job => (
                <LaterJobRow
                  key={job.id}
                  job={job}
                  onPress={() =>
                    navigation.navigate('TaskDetail', { requestId: job.id })
                  }
                />
              ))}
            </Card>
          </View>
        ) : null}

        {/* Completed today — shows finished multi-day and short-day jobs so
            the provider has a full picture of what happened today. */}
        {completedToday.length > 0 ? (
          <View>
            <Text
              style={[styles.sectionLabel, { color: theme.colors.textMuted }]}
            >
              COMPLETED TODAY
            </Text>
            <Card>
              {completedToday.map(job => (
                <LaterJobRow
                  key={job.id}
                  job={job}
                  onPress={() =>
                    navigation.navigate('TaskDetail', { requestId: job.id })
                  }
                />
              ))}
            </Card>
          </View>
        ) : null}

        {/* Availability */}
        <Card style={styles.availabilityCard}>
          <View style={styles.availabilityText}>
            <Text
              style={[styles.availabilityLabel, { color: theme.colors.text }]}
            >
              Available for work
            </Text>
            <Text
              style={[
                styles.availabilityHint,
                { color: theme.colors.textMuted },
              ]}
            >
              {availabilityValue
                ? 'Admin can assign you new jobs.'
                : "You won't be assigned new jobs until you turn this back on."}
            </Text>
          </View>
          <Switch
            value={availabilityValue}
            onValueChange={next => setAvailability.mutate(next)}
            trackColor={{
              false: theme.colors.border,
              true: theme.colors.primary,
            }}
            thumbColor={theme.colors.surface}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1 },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellIcon: { width: 22, height: 22 },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  scroll: { paddingBottom: 32 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    marginBottom: 8,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  nextUpCard: {
    gap: 6,
  },
  nextUpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  badge: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  countdown: {
    fontSize: 13,
    fontWeight: '600',
  },
  nextUpTitle: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  nextUpCustomer: {
    fontSize: 13,
    marginTop: 2,
  },
  nextUpAddress: {
    fontSize: 12,
    marginTop: 8,
    lineHeight: 18,
  },
  nextUpActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  laterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  laterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  laterBody: { flex: 1 },
  laterTime: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  laterTitle: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  laterMeta: { fontSize: 12, marginTop: 2 },
  availabilityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  soundBanner: {
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  soundBannerText: { gap: 4 },
  soundBannerTitle: { fontSize: 14, fontWeight: '700' },
  soundBannerHint: { fontSize: 12, lineHeight: 16 },
  availabilityText: { flex: 1 },
  availabilityLabel: { fontSize: 14, fontWeight: '600' },
  availabilityHint: { fontSize: 12, marginTop: 2, lineHeight: 16 },
});
